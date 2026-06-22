/**
 * Pure helpers that mirror the Suppliers table's filter + pagination logic.
 * Used by both the UI export-scope dialog and by Playwright assertions so the
 * filter matrix maps to the SAME expected supplier IDs in both places.
 *
 * Keeping this pure (no DOM, no React) lets us cover it with fast unit tests.
 */

export interface SupplierLike {
  id: string;
  name: string;
  email: string;
  country: string;
  currency: string;
  paymentMethod: string;
  isActive: boolean;
}

export interface ExportScopeFilters {
  search?: string;
  country?: string; // "all" or value
  currency?: string; // "all" or value
  paymentMethod?: string; // "all" or value
  activeOnly?: boolean;
}

export function filterSuppliers<T extends SupplierLike>(
  rows: readonly T[],
  f: ExportScopeFilters = {},
): T[] {
  const q = (f.search ?? "").trim().toLowerCase();
  return rows.filter((s) => {
    if (q) {
      const hay = `${s.name} ${s.email} ${s.country}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (f.country && f.country !== "all" && s.country !== f.country) return false;
    if (f.currency && f.currency !== "all" && s.currency !== f.currency) return false;
    if (
      f.paymentMethod &&
      f.paymentMethod !== "all" &&
      s.paymentMethod !== f.paymentMethod
    )
      return false;
    if (f.activeOnly && !s.isActive) return false;
    return true;
  });
}

export function paginate<T>(rows: readonly T[], page: number, pageSize: number): T[] {
  if (pageSize <= 0) return [...rows];
  const start = Math.max(0, (page - 1) * pageSize);
  return rows.slice(start, start + pageSize);
}

export function pageCount(total: number, pageSize: number): number {
  if (pageSize <= 0) return 1;
  return Math.max(1, Math.ceil(total / pageSize));
}

/**
 * Returns the supplier IDs for a given scope: "filtered" returns every row that
 * matches the filters, "page" returns just the rows currently visible on `page`.
 */
export function scopeIds<T extends SupplierLike>(
  rows: readonly T[],
  f: ExportScopeFilters,
  scope: "filtered" | "page",
  page = 1,
  pageSize = 10,
): string[] {
  const filtered = filterSuppliers(rows, f);
  const slice = scope === "page" ? paginate(filtered, page, pageSize) : filtered;
  return slice.map((r) => r.id);
}
