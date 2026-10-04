export type StatusFilter = "all" | "pass" | "fail";
export type RangePreset = "all" | "today" | "7d" | "30d" | "custom";

export interface ConvergenceFilters {
  status: StatusFilter;
  range: RangePreset;
  from?: string; // yyyy-MM-dd
  to?: string;   // yyyy-MM-dd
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
