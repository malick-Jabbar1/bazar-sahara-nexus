import type { Customer, Order, Product, Supplier } from '@/types';
import { customerKey } from './receivables';
import { entryDelta, supplierAccount, roundMoney, type SupplierEntry } from './supplierPayables';
export const reportDay = (date: string) => date.slice(0, 10);
export function inReportDates(date: string, from = '', to = '') {
  const day = reportDay(date);
  return !Number.isNaN(Date.parse(date)) && (!from || day >= from) && (!to || day <= to) && (!from || !to || from <= to);
}
export interface ReportParty { id: string; name: string; phone?: string; }
export function customerParties(customers: Customer[], orders: Order[]): ReportParty[] {
  const map = new Map<string, ReportParty>(customers.map(c => [c.id, c]));
  for (const o of orders) { const id = customerKey(o); if (id && !map.has(id)) map.set(id, { id, name: o.customerName || 'Customer', phone: o.customerPhone }); }
  return [...map.values()];
}
export function partyMatches(p: ReportParty, search: string) {
  return `${p.name} ${p.phone || ''}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
}
export function customerMatches(o: Order, id: string) { return !id || id === 'all' || (id === 'walk-in' ? !customerKey(o) : customerKey(o) === id); }
/** Supplier attribution is explicitly the CURRENT catalog, not historical purchase sourcing. */
export function supplierOrders(orders: Order[], products: Product[], supplier = 'all'): Order[] {
  if (!supplier || supplier === 'all') return orders;
  const ids = new Set(products.filter(p => supplier === 'unassigned' ? !p.supplierId : p.supplierId === supplier).map(p => p.id));
  return orders.flatMap(o => {
    const items = o.items.filter(i => ids.has(i.productId));
    if (!items.length) return [];
    const base = o.items.reduce((n, i) => n + i.total, 0);
    const subtotal = items.reduce((n, i) => n + i.total, 0);
    const ratio = base > 0 ? subtotal / base : items.length / Math.max(o.items.length, 1);
    return [{ ...o, items, subtotal: roundMoney(o.subtotal * ratio), tax: roundMoney(o.tax * ratio), discount: roundMoney(o.discount * ratio), total: roundMoney(o.total * ratio), paidAmount: o.paidAmount === undefined ? undefined : roundMoney(o.paidAmount * ratio), dueAmount: o.dueAmount === undefined ? undefined : roundMoney(o.dueAmount * ratio) }];
  });
}
/** Signed period movements retain reversals on the correction date; balances include prior history. */
export function supplierReportRows(suppliers: Supplier[], entries: SupplierEntry[], from = '', to = '', today?: string) {
  const known = new Map(suppliers.map(s => [s.id, s]));
  for (const e of entries) if (!known.has(e.supplierId)) known.set(e.supplierId, { id: e.supplierId, name: e.supplierName, phone: '', currency: e.currency, isActive: false } as Supplier);
  return [...known.values()].map(s => {
    const all = entries.filter(e => e.supplierId === s.id && (!to || e.date <= to));
    const account = supplierAccount(all, s.id, to || today);
    const period = all.filter(e => inReportDates(e.date, from, to));
    let billed = 0, openingAdded = 0, paid = 0, credits = 0;
    for (const e of period) {
      const type = e.type === 'reversal' ? all.find(t => t.id === e.reversesId)?.type : e.type;
      const delta = entryDelta(e, all);
      if (type === 'invoice') billed += delta;
      if (type === 'opening') openingAdded += delta;
      if (type === 'payment') paid -= delta;
      if (type === 'credit') credits -= delta;
    }
    const openingBalance = roundMoney(all.filter(e => from && e.date < from).reduce((n, e) => n + entryDelta(e, all), 0));
    return { ...s, currency: all[0]?.currency || s.currency, billed: roundMoney(billed), openingAdded: roundMoney(openingAdded), paid: roundMoney(paid), credits: roundMoney(credits), openingBalance, balance: account.balance, overdue: account.overdue, account, period };
  });
}
