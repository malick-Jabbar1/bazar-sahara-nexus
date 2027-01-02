import { describe, expect, it } from "vitest";
import { blankPromotion, deleteStoreConfirmed, isAllowedButtonUrl, mediaProblem, parseYouTubeId, promotionProblem, promotionStatus, visiblePromotions, type StorePromotion } from "./promotions";

const NOW = new Date("2027-01-02T10:00:00Z").getTime();
const promo = (over: Partial<StorePromotion>): StorePromotion => ({ ...blankPromotion("a"), title: "Offer", ...over });

describe("YouTube links", () => {
  it("reads the video ID from the usual link shapes", () => {
    for (const link of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ?t=5", "https://youtube.com/shorts/dQw4w9WgXcQ", "https://m.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"]) {
      expect(parseYouTubeId(link)).toBe("dQw4w9WgXcQ");
    }
  });
  it("rejects other sites and broken links", () => {
    expect(parseYouTubeId("https://example.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYouTubeId("https://youtube.com/watch?v=short")).toBeNull();
    expect(parseYouTubeId("javascript:alert(1)")).toBeNull();
    expect(parseYouTubeId("")).toBeNull();
  });
});

describe("button links", () => {
  it("allows secure links and app pages only", () => {
    expect(isAllowedButtonUrl("https://wa.me/923127955084")).toBe(true);
    expect(isAllowedButtonUrl("/software")).toBe(true);
    expect(isAllowedButtonUrl("http://example.com")).toBe(false);
    expect(isAllowedButtonUrl("javascript:alert(1)")).toBe(false);
    expect(isAllowedButtonUrl("//evil.example")).toBe(false);
  });
});

describe("what a store sees", () => {
  it("hides ended, not-yet-started and dismissed promotions, highest priority first", () => {
    const list = [
      promo({ id: "low", priority: 1 }),
      promo({ id: "ended", ends_at: "2027-01-02T09:59:00Z" }),
      promo({ id: "future", starts_at: "2027-01-03T00:00:00Z" }),
      promo({ id: "hidden", priority: 9 }),
      promo({ id: "high", priority: 5, starts_at: "2027-01-01T00:00:00Z", ends_at: "2027-01-05T00:00:00Z" }),
    ];
    expect(visiblePromotions(list, ["hidden"], NOW).map((p) => p.id)).toEqual(["high", "low"]);
  });
});

describe("status shown to the Super Admin", () => {
  it("reports paused, scheduled, ended and showing", () => {
    expect(promotionStatus({ active: false, starts_at: null, ends_at: null }, NOW)).toBe("paused");
    expect(promotionStatus({ active: true, starts_at: "2027-02-01T00:00:00Z", ends_at: null }, NOW)).toBe("scheduled");
    expect(promotionStatus({ active: true, starts_at: null, ends_at: "2027-01-01T00:00:00Z" }, NOW)).toBe("ended");
    expect(promotionStatus({ active: true, starts_at: null, ends_at: null }, NOW)).toBe("live");
  });
});

describe("saving a promotion", () => {
  const base = { ...blankPromotion("a"), title: "New year offer" };
  it("accepts a complete text promotion for all stores", () => expect(promotionProblem(base)).toBeUndefined());
  it("requires a title", () => expect(promotionProblem({ ...base, title: " " })).toMatch(/title/));
  it("requires a target for each audience", () => {
    expect(promotionProblem({ ...base, audience: "stores" })).toMatch(/store/);
    expect(promotionProblem({ ...base, audience: "business" })).toMatch(/business type/);
    expect(promotionProblem({ ...base, audience: "plan" })).toMatch(/plan/);
    expect(promotionProblem({ ...base, audience: "plan", target_plans: ["monthly"] })).toBeUndefined();
  });
  it("requires the video that was chosen", () => {
    expect(promotionProblem({ ...base, video_kind: "upload" })).toMatch(/video file/);
    expect(promotionProblem({ ...base, video_kind: "upload" }, { video: true })).toBeUndefined();
    expect(promotionProblem({ ...base, video_kind: "youtube" })).toMatch(/YouTube/);
  });
  it("requires button text and link together, and a safe link", () => {
    expect(promotionProblem({ ...base, button_label: "Open" })).toMatch(/both/);
    expect(promotionProblem({ ...base, button_label: "Open", button_url: "http://x.com" })).toMatch(/https/);
    expect(promotionProblem({ ...base, button_label: "Open", button_url: "/software" })).toBeUndefined();
  });
  it("requires the end after the start", () => {
    expect(promotionProblem({ ...base, starts_at: "2027-01-05T00:00:00Z", ends_at: "2027-01-04T00:00:00Z" })).toMatch(/end date/);
  });
});

describe("media files", () => {
  it("limits images to 2 MB and videos to 50 MB of supported types", () => {
    expect(mediaProblem("image", { size: 1000, type: "image/png" })).toBeUndefined();
    expect(mediaProblem("image", { size: 3 * 1024 * 1024, type: "image/png" })).toMatch(/2 MB/);
    expect(mediaProblem("image", { size: 1000, type: "image/gif" })).toMatch(/PNG/);
    expect(mediaProblem("video", { size: 1000, type: "video/mp4" })).toBeUndefined();
    expect(mediaProblem("video", { size: 51 * 1024 * 1024, type: "video/mp4" })).toMatch(/50 MB/);
    expect(mediaProblem("video", { size: 1000, type: "video/quicktime" })).toMatch(/MP4/);
  });
});

describe("Delete Store confirmation", () => {
  it("needs the exact store name", () => {
    expect(deleteStoreConfirmed("Samadia", "Samadia")).toBe(true);
    expect(deleteStoreConfirmed("Samadia", " Samadia ")).toBe(true);
    expect(deleteStoreConfirmed("Samadia", "samadia")).toBe(false);
    expect(deleteStoreConfirmed("Samadia", "")).toBe(false);
  });
});
