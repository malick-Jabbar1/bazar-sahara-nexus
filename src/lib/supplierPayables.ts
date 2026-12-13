export type SupplierEntryType = "invoice" | "opening" | "payment" | "credit" | "reversal";
export interface SupplierEntry {
  id: string; supplierId: string; supplierName: string; currency: string;
  type: SupplierEntryType; amount: number; date: string; createdAt: string;
  reference: string; note?: string; dueDate?: string; method?: string;
  sourcePoId?: string; reversesId?: string; createdBy?: string;
}
export const roundMoney = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export function validateSupplierEntry(entry: SupplierEntry) {
  if (!entry.id || !entry.supplierId || !entry.supplierName || !/^[A-Z]{3}$/.test(entry.currency)) throw new Error("Select a valid supplier and currency.");
  if (!["invoice", "opening", "payment", "credit", "reversal"].includes(entry.type)) throw new Error("Invalid entry type.");
  if (!Number.isFinite(entry.amount) || entry.amount <= 0 || roundMoney(entry.amount) <= 0) throw new Error("Amount must be greater than zero.");
  const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
  if (!validDate(entry.date) || (entry.dueDate && (!validDate(entry.dueDate) || entry.dueDate < entry.date))) throw new Error("Enter valid dates; the due date cannot precede the bill date.");
  if (typeof entry.createdAt !== "string" || Number.isNaN(Date.parse(entry.createdAt))) throw new Error("Invalid entry creation date.");
  if (typeof entry.reference !== "string" || !entry.reference.trim()) throw new Error("A bill or payment reference is required.");
  if (entry.type === "reversal" && !entry.reversesId) throw new Error("Select the entry to reverse.");
}
const entryOrder = (a: SupplierEntry, b: SupplierEntry) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || ((a.type === "invoice" || a.type === "opening" ? 0 : a.type === "reversal" ? 2 : 1) - (b.type === "invoice" || b.type === "opening" ? 0 : b.type === "reversal" ? 2 : 1)) || a.id.localeCompare(b.id);
export function activeSupplierEntries(entries: SupplierEntry[]) {
  const reversed = new Set(entries.filter(e => e.type === "reversal").map(e => e.reversesId));
  return entries.filter(e => e.type !== "reversal" && !reversed.has(e.id));
}
export function entryDelta(entry: SupplierEntry, entries: SupplierEntry[]): number {
  if (entry.type === "reversal") { const original = entries.find(e => e.id === entry.reversesId); return original && original.type !== "reversal" ? -entryDelta(original, entries) : 0; }
  return (entry.type === "invoice" || entry.type === "opening" ? 1 : -1) * entry.amount;
}
/** Recomputes balances and FIFO allocation from immutable entries; never edits a bill. */
export function supplierAccount(entries: SupplierEntry[], supplierId: string, today = new Date().toISOString().slice(0, 10)) {
  const all = entries.filter(e => e.supplierId === supplierId);
  const active = activeSupplierEntries(all);
  const billed = roundMoney(active.filter(e => e.type === "invoice" || e.type === "opening").reduce((n, e) => n + e.amount, 0));
  const paid = roundMoney(active.filter(e => e.type === "payment").reduce((n, e) => n + e.amount, 0));
  const credits = roundMoney(active.filter(e => e.type === "credit").reduce((n, e) => n + e.amount, 0));
  let available = roundMoney(paid + credits);
  const bills = active.filter(e => e.type === "invoice" || e.type === "opening").sort((a, b) => entryOrder(a, b)).map(e => {
    const applied = roundMoney(Math.min(available, e.amount)); available = roundMoney(available - applied);
    const due = roundMoney(e.amount - applied);
    return { ...e, applied, due, status: due === 0 ? "Paid" : applied > 0 ? "Partial" : "Unpaid", overdue: due > 0 && !!e.dueDate && e.dueDate < today };
  });
  let running = 0;
  const ledger = [...all].sort((a, b) => entryOrder(a, b)).map(e => {
    const delta = entryDelta(e, all); running = roundMoney(running + delta);
    return { ...e, delta, balance: running, reversed: all.some(r => r.reversesId === e.id) };
  });
  return { billed, paid, credits, balance: roundMoney(billed - paid - credits), bills, ledger, overdue: roundMoney(bills.filter(b => b.overdue).reduce((n, b) => n + b.due, 0)) };
}
export function planSupplierEntries(existing: SupplierEntry[], additions: SupplierEntry[]): SupplierEntry[] {
  const result = [...existing];
  for (const input of additions) {
    const entry = { ...input, amount: roundMoney(input.amount), reference: input.reference.trim() };
    validateSupplierEntry(entry);
    if (result.some(e => e.id === entry.id)) throw new Error("This entry has already been recorded.");
    if (result.some(e => e.supplierId === entry.supplierId && e.currency !== entry.currency)) throw new Error("Supplier currency cannot change while its ledger contains entries.");
    if ((entry.type === "invoice" || entry.type === "opening") && result.some(e => e.supplierId === entry.supplierId && ["invoice", "opening"].includes(e.type) && e.reference.toLowerCase() === entry.reference.toLowerCase() && !result.some(r => r.reversesId === e.id))) throw new Error("This supplier bill reference already exists.");
    if (entry.sourcePoId && result.some(e => e.sourcePoId === entry.sourcePoId)) throw new Error("This purchase order already has a supplier bill.");
    if (entry.type === "reversal") {
      const target = result.find(e => e.id === entry.reversesId);
      if (!target || target.supplierId !== entry.supplierId || target.type === "reversal" || result.some(e => e.reversesId === target.id) || target.amount !== entry.amount) throw new Error("This entry cannot be reversed.");
      if (!entry.note?.trim()) throw new Error("Enter a reason for the reversal.");
    }
    if ((entry.type === "payment" || entry.type === "credit") && entry.amount > supplierAccount(result, entry.supplierId).balance) throw new Error("Amount is more than the remaining supplier balance.");
    if (entry.type === "payment" && !entry.method) throw new Error("Select a payment method.");
    result.push(entry);
    if (supplierAccount(result, entry.supplierId).balance < 0) throw new Error("Reverse related payments or credits before reversing this bill.");
  }
  return result;
}
/** Unique-ID union preserves simultaneous offline entries; never overwrites posted evidence. */
export function mergeSupplierEntries(local: SupplierEntry[], remote: SupplierEntry[]) {
  const map = new Map(local.map(e => [e.id, e]));
  for (const e of remote) { validateSupplierEntry(e); if (!map.has(e.id)) map.set(e.id, e); }
  return [...map.values()];
}
