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

import { runsToCsv, buildTrend } from "./convergenceFilters";
describe("runsToCsv", () => {
  it("escapes and guards formulas", () => {
    const csv = runsToCsv([{ created_at: "x", run_label: '=cmd,"a"', status: "fail", branch: null, commit_sha: null, total_cycles: 2, failed_cycles: 1, summary_html_url: null, ci_run_url: null }]);
    expect(csv.split("\n")[1]).toBe(`x,"'=cmd,""a""",fail,,,2,1,,`);
  });
});
describe("buildTrend", () => {
  it("groups by day with pass rate and deltas", () => {
    const t = buildTrend([
      { id: "1", created_at: new Date(2026, 0, 2, 10).toISOString(), status: "pass", failed_cycles: 0 },
      { id: "2", created_at: new Date(2026, 0, 2, 11).toISOString(), status: "fail", failed_cycles: 2 },
      { id: "3", created_at: new Date(2026, 0, 1, 11).toISOString(), status: "fail", failed_cycles: 1 },
    ], { "2": 3, "3": 1 });
    expect(t).toEqual([
      { day: "2026-01-01", runs: 1, passRate: 0, divergedCycles: 1, absDelta: 1 },
      { day: "2026-01-02", runs: 2, passRate: 50, divergedCycles: 2, absDelta: 3 },
    ]);
  });
});
