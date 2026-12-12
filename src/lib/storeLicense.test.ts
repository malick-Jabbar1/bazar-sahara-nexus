import { describe, it, expect } from "vitest";
import { evaluateLicense, nextRenewal, type LicenseInfo } from "./storeLicense";

const base: LicenseInfo = { status: "active", plan_type: "monthly", renewal_date: "2026-12-20", grace_days: 5, server_time: "2026-12-12T08:00:00Z" };
const at = (iso: string) => new Date(iso).getTime();

describe("evaluateLicense", () => {
  it("never locks a Forever store for payment", () => {
    expect(evaluateLicense({ ...base, plan_type: "forever", renewal_date: "2020-01-01" }, at("2026-12-12T08:00:00Z"), 0, true).locked).toBe(false);
  });
  it("blocked status always locks, even Forever", () => {
    expect(evaluateLicense({ ...base, plan_type: "forever", status: "blocked" }, at("2026-12-12T08:00:00Z"), 0, true).state).toBe("blocked");
  });
  it("monthly store past due stays open during grace, then locks", () => {
    expect(evaluateLicense({ ...base, server_time: "2026-12-23T08:00:00Z" }, 0, 0, true).state).toBe("grace");
    expect(evaluateLicense({ ...base, server_time: "2026-12-26T08:00:00Z" }, 0, 0, true).locked).toBe(true);
  });
  it("locks when the device clock is moved back while offline", () => {
    expect(evaluateLicense(base, at("2026-12-01T00:00:00Z"), at("2026-12-12T08:00:00Z"), false).state).toBe("clock_tampered");
  });
  it("requires online check after 5 offline days", () => {
    expect(evaluateLicense(base, at("2026-12-18T09:00:00Z"), at("2026-12-12T08:00:00Z"), false).state).toBe("verify_online");
  });
});

describe("nextRenewal", () => {
  it("monthly payment adds one month from the current renewal date", () => {
    expect(nextRenewal("monthly", "2026-12-20", new Date("2026-12-12"))).toBe("2027-01-20");
  });
  it("yearly overdue payment extends one year from today", () => {
    expect(nextRenewal("yearly", "2026-01-01", new Date("2026-12-12"))).toBe("2027-12-12");
  });
  it("forever has no renewal", () => expect(nextRenewal("forever", null)).toBeNull());
});
