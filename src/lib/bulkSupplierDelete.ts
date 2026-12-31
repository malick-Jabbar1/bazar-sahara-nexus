import { deleteProducts } from "@/lib/bulkProductDelete";

/**
 * Splits chosen suppliers into those that can be removed and those that must
 * stay because bills, payments, purchases or expenses refer to them.
 */
export function planSupplierRemoval(ids: string[], hasHistory: (id: string) => boolean): { removable: string[]; kept: string[] } {
  const removable: string[] = [], kept: string[] = [];
  for (const id of new Set(ids)) {
    let history = true;
    try { history = hasHistory(id); } catch { history = true; }
    (history ? kept : removable).push(id);
  }
  return { removable, kept };
}

/** Removes only history-free suppliers; anything with records is left untouched. */
export function deleteSuppliers(ids: string[], hasHistory: (id: string) => boolean, remove: (id: string) => boolean) {
  const plan = planSupplierRemoval(ids, hasHistory);
  return { ...deleteProducts(plan.removable, remove), kept: plan.kept };
}
