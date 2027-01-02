import { describe, expect, it, vi } from "vitest";
import { createPromotionActivity, type PromotionActivityKind } from "./promotionActivity";

describe("promotion display activity", () => {
  it("counts one view and one click despite concurrent repeated reports", async () => {
    const send = vi.fn(async (_kind: PromotionActivityKind) => true);
    const activity = createPromotionActivity(send);
    await Promise.all([activity.record("view"), activity.record("view"), activity.record("click"), activity.record("click")]);
    expect(send.mock.calls.map(([kind]) => kind)).toEqual(["view", "click"]);
  });
  it("records a view before an immediate action click", async () => {
    const send = vi.fn(async (_kind: PromotionActivityKind) => true);
    await createPromotionActivity(send).record("click");
    expect(send.mock.calls.map(([kind]) => kind)).toEqual(["view", "click"]);
  });
  it("does not report clicks when the view is refused or offline", async () => {
    const send = vi.fn(async (_kind: PromotionActivityKind) => false);
    await createPromotionActivity(send).record("click");
    expect(send.mock.calls.map(([kind]) => kind)).toEqual(["view"]);
  });
  it("allows retry after a failed request without recounting successful views", async () => {
    const send = vi.fn().mockResolvedValueOnce(true).mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(true);
    const activity = createPromotionActivity(send);
    await activity.record("click");
    await activity.record("click");
    expect(send.mock.calls.map(([kind]) => kind)).toEqual(["view", "click", "click"]);
  });
});