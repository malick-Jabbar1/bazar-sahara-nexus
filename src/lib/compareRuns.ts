export interface CmpCycle { cycle: number; expected: number | null; actual: number | null; diverged: boolean }
export interface CmpRow {
  cycle: number; a?: CmpCycle; b?: CmpCycle;
  change: "same" | "expected" | "actual" | "both" | "status" | "only-a" | "only-b";
  statusChanged: boolean;
}

/** Align two runs' cycles by cycle number and classify what changed from A to B. */
export function compareCycles(a: CmpCycle[], b: CmpCycle[]): CmpRow[] {
  const nums = [...new Set([...a, ...b].map((c) => c.cycle))].sort((x, y) => x - y);
  return nums.map((cycle) => {
    const ca = a.find((c) => c.cycle === cycle);
    const cb = b.find((c) => c.cycle === cycle);
    if (!ca) return { cycle, b: cb, change: "only-b", statusChanged: true };
    if (!cb) return { cycle, a: ca, change: "only-a", statusChanged: true };
    const e = ca.expected !== cb.expected;
    const act = ca.actual !== cb.actual;
    const statusChanged = ca.diverged !== cb.diverged;
    const change = e && act ? "both" : e ? "expected" : act ? "actual" : statusChanged ? "status" : "same";
    return { cycle, a: ca, b: cb, change, statusChanged };
  });
}
