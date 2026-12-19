/** Deletes each chosen product once and reports which ones could not be removed. */
export function deleteProducts(ids: string[], remove: (id: string) => boolean): { deleted: string[]; failed: string[] } {
  const deleted: string[] = [], failed: string[] = [];
  for (const id of new Set(ids)) {
    let ok = false;
    try { ok = remove(id); } catch { ok = false; }
    (ok ? deleted : failed).push(id);
  }
  return { deleted, failed };
}
