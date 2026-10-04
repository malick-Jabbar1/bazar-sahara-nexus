import { describe, it, expect } from "vitest";
import { filterRuns } from "./convergenceFilters";

const now = new Date(2026, 9, 1, 12);
const runs = [
  { id: "a", created_at: new Date(2026, 9, 1, 9).toISOString(), status: "fail" },
  { id: "b", created_at: new Date(2026, 8, 28, 9).toISOString(), status: "pass" },
  { id: "c", created_at: new Date(2026, 7, 1, 9).toISOString(), status: "fail" },
];

describe("filterRuns", () => {
  it("filters by status", () => {
    expect(filterRuns(runs, { status: "fail", range: "all" }, now).map((r) => r.id)).toEqual(["a", "c"]);
  });
  it("filters by preset ranges", () => {
    expect(filterRuns(runs, { status: "all", range: "today" }, now).map((r) => r.id)).toEqual(["a"]);
    expect(filterRuns(runs, { status: "all", range: "7d" }, now).map((r) => r.id)).toEqual(["a", "b"]);
  });
  it("custom range is inclusive of the end day", () => {
    expect(filterRuns(runs, { status: "all", range: "custom", from: "2026-09-28", to: "2026-09-28" }, now).map((r) => r.id)).toEqual(["b"]);
  });
  it("combines status and range", () => {
    expect(filterRuns(runs, { status: "fail", range: "30d" }, now).map((r) => r.id)).toEqual(["a"]);
  });
});
