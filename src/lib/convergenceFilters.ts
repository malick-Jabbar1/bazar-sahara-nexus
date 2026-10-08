export type StatusFilter = "all" | "pass" | "fail";
export type RangePreset = "all" | "today" | "7d" | "30d" | "custom";

export interface ConvergenceFilters {
  status: StatusFilter;
  range: RangePreset;
  from?: string; // yyyy-MM-dd
  to?: string;   // yyyy-MM-dd
  cycle?: number;
  divergence?: "any" | "diverged" | "matched";
}

export const DEFAULT_FILTERS: ConvergenceFilters = { status: "all", range: "30d" };
export const FILTERS_KEY = "convergence-run-filters";

/** Resolve a filter to an inclusive [start, end) window, or nulls for "no bound". */
export function resolveRange(f: ConvergenceFilters, now = new Date()): { start: Date | null; end: Date | null } {
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const today = startOfDay(now);
  const day = 24 * 60 * 60 * 1000;
  switch (f.range) {
    case "today": return { start: today, end: null };
    case "7d": return { start: new Date(today.getTime() - 6 * day), end: null };
    case "30d": return { start: new Date(today.getTime() - 29 * day), end: null };
    case "custom": {
      const start = f.from ? startOfDay(new Date(f.from + "T00:00:00")) : null;
      const end = f.to ? new Date(startOfDay(new Date(f.to + "T00:00:00")).getTime() + day) : null;
      return { start, end };
    }
    default: return { start: null, end: null };
  }
}

export function filterRuns<T extends { created_at: string; status: string }>(
  runs: T[], f: ConvergenceFilters, now = new Date(),
): T[] {
  const { start, end } = resolveRange(f, now);
  return runs.filter((r) => {
    if (f.status !== "all" && r.status !== f.status) return false;
    const t = new Date(r.created_at).getTime();
    if (start && t < start.getTime()) return false;
    if (end && t >= end.getTime()) return false;
    return true;
  });
}

export function loadFilters(): ConvergenceFilters {
  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    return raw ? { ...DEFAULT_FILTERS, ...JSON.parse(raw) } : DEFAULT_FILTERS;
  } catch { return DEFAULT_FILTERS; }
}

export function saveFilters(f: ConvergenceFilters) {
  try { localStorage.setItem(FILTERS_KEY, JSON.stringify(f)); } catch { /* ignore */ }
}

export interface RunLike { created_at: string; status: string; run_label: string; branch: string | null;
  commit_sha: string | null; total_cycles: number; failed_cycles: number; summary_html_url: string | null; ci_run_url: string | null }

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // block spreadsheet formula injection
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export function runsToCsv(runs: RunLike[]): string {
  const header = ["created_at", "run_label", "status", "branch", "commit_sha", "total_cycles", "failed_cycles", "summary_html_url", "ci_run_url"];
  const rows = runs.map((r) => [r.created_at, r.run_label, r.status, r.branch, r.commit_sha, r.total_cycles, r.failed_cycles, r.summary_html_url, r.ci_run_url].map(csvCell).join(","));
  return [header.join(","), ...rows].join("\n");
}

export interface DayPoint { day: string; runs: number; passRate: number; divergedCycles: number; absDelta: number }

/** Group runs by local day (yyyy-MM-dd), oldest first. `deltaByRun` = summed |actual-expected| per run id. */
export function buildTrend<T extends { id: string; created_at: string; status: string; failed_cycles: number }>(
  runs: T[], deltaByRun: Record<string, number> = {},
): DayPoint[] {
  const map = new Map<string, { runs: number; pass: number; diverged: number; delta: number }>();
  for (const r of runs) {
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const e = map.get(key) ?? { runs: 0, pass: 0, diverged: 0, delta: 0 };
    e.runs++; if (r.status === "pass") e.pass++;
    e.diverged += r.failed_cycles; e.delta += deltaByRun[r.id] ?? 0;
    map.set(key, e);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, e]) => ({
    day, runs: e.runs, passRate: Math.round((e.pass / e.runs) * 100), divergedCycles: e.diverged, absDelta: e.delta,
  }));
}

export type DivergenceFilter = "any" | "diverged" | "matched";
export interface CycleRow { run_id: string; cycle: number; diverged: boolean; expected: number | null; actual: number | null }

/**
 * Narrow runs by per-cycle divergence.
 * - cycle set: keep runs that HAVE that cycle and (for diverged/matched) whose cycle has that state.
 * - cycle unset: "diverged" = any cycle diverged; "matched" = has cycles and none diverged.
 */
export function filterByCycles<T extends { id: string }>(
  runs: T[], cycles: CycleRow[], cycle: number | null, divergence: DivergenceFilter,
): T[] {
  if (cycle == null && divergence === "any") return runs;
  const byRun = new Map<string, CycleRow[]>();
  cycles.forEach((c) => { const l = byRun.get(c.run_id) ?? []; l.push(c); byRun.set(c.run_id, l); });
  return runs.filter((r) => {
    const list = byRun.get(r.id) ?? [];
    const scoped = cycle == null ? list : list.filter((c) => c.cycle === cycle);
    if (!scoped.length) return false;
    if (divergence === "diverged") return scoped.some((c) => c.diverged);
    if (divergence === "matched") return scoped.every((c) => !c.diverged);
    return true;
  });
}
