import { describe, it, expect } from "vitest";
import { compareCycles } from "./compareRuns";

describe("compareCycles", () => {
  it("classifies changes", () => {
    const rows = compareCycles(
      [{ cycle: 1, expected: 5, actual: 5, diverged: false }, { cycle: 2, expected: 52, actual: 51, diverged: true }, { cycle: 3, expected: 9, actual: 9, diverged: false }],
      [{ cycle: 1, expected: 5, actual: 5, diverged: false }, { cycle: 2, expected: 52, actual: 52, diverged: false }, { cycle: 4, expected: 1, actual: 1, diverged: false }],
    );
    expect(rows.map((r) => [r.cycle, r.change, r.statusChanged])).toEqual([
      [1, "same", false], [2, "actual", true], [3, "only-a", true], [4, "only-b", true],
    ]);
  });
});
