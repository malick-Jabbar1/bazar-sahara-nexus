import { describe, it, expect } from 'vitest';
import type { Order, Product, Supplier, Customer } from '@/types';
import { customerMatches, customerParties, partyMatches, inReportDates, supplierOrders, supplierReportRows } from './reportFilters';
import type { SupplierEntry } from './supplierPayables';
import { salesProfit } from './profitAnalysis';
const supplier = { id: 's', name: 'Supplier', phone: '03001234567', currency: 'PKR', isActive: true } as Supplier;
const product = { id: 'p', name: 'Rice', supplierId: 's', cost: 999 } as Product;
const order: Order = { id: 'o', orderNumber: 'INV-1', customerId: 'c', customerName: 'Ali', items: [{ productId: 'p', productName: 'Rice', quantity: 1, price: 100, total: 100, purchasePrice: 60 }, { productId: 'q', productName: 'Oil', quantity: 1, price: 300, total: 300, purchasePrice: 200 }], subtotal: 400, tax: 72, discount: 40, total: 432, paidAmount: 200, dueAmount: 232, status: 'confirmed', paymentStatus: 'partial', paymentMethod: 'cash', createdAt: '2026-12-01T10:00:00Z', updatedAt: '2026-12-01T10:00:00Z' };
const entry = (id: string, type: SupplierEntry['type'], amount: number, date: string, extra = {}): SupplierEntry => ({ id, type, amount, date, supplierId: 's', supplierName: 'Supplier', currency: 'PKR', reference: id, createdAt: `${date}T10:00:00Z`, ...extra });
describe('report filters', () => {
  it('matches only the selected customer', () => { expect(customerMatches(order,'c')).toBe(true); expect(customerMatches(order,'other')).toBe(false); });
  it('separates unnamed walk-in from named customers without IDs', () => { expect(customerMatches({ ...order, customerId: undefined, customerName: undefined }, 'walk-in')).toBe(true); expect(customerMatches({ ...order, customerId: undefined }, 'walk-in')).toBe(false); });
  it('retains unregistered customer keys and de-duplicates registered IDs', () => { const parties = customerParties([{ id: 'c', name: 'Ali' } as Customer], [order, { ...order, customerId: undefined, customerName: 'Sara', customerPhone: '0300' }]); expect(parties.map(p => p.id)).toEqual(['c','name:sara|0300']); });
  it('searches names case-insensitively and phone numbers', () => { expect(partyMatches(supplier, 'SUPP')).toBe(true); expect(partyMatches(supplier,'1234567')).toBe(true); expect(partyMatches(supplier,'missing')).toBe(false); });
  it('includes both date boundaries and excludes invalid or reversed dates', () => { expect(inReportDates('2026-12-01T23:59:00Z','2026-12-01','2026-12-01')).toBe(true); expect(inReportDates('2026-12-02','2026-12-01','2026-12-01')).toBe(false); expect(inReportDates('bad')).toBe(false); expect(inReportDates('2026-12-01','2026-12-02','2026-12-01')).toBe(false); });
  it('supplier filtering includes only matching lines with proportional discount, tax and total', () => { const result = supplierOrders([order],[product],'s')[0]; expect(result.items.map(i => i.productId)).toEqual(['p']); expect(result).toMatchObject({ subtotal: 100, tax: 18, discount: 10, total: 108, paidAmount: 50, dueAmount: 58 }); expect(order.items).toHaveLength(2); });
  it('does not include a whole mixed invoice or unknown/deleted products', () => { expect(supplierOrders([order],[product],'other')).toEqual([]); expect(supplierOrders([order],[],'s')).toEqual([]); });
  it('all suppliers keeps original invoices unchanged', () => expect(supplierOrders([order],[product],'all')[0]).toBe(order));
  it('unassigned uses only catalog products without a supplier', () => expect(supplierOrders([order],[{ ...product, supplierId: undefined }],'unassigned')[0].total).toBe(108));
  it('filtered profit uses sale-time purchase prices, never current costs', () => { expect(salesProfit(supplierOrders([order],[product],'s'),[],'all',new Date('2026-12-13')).profit).toBe(30); const missing = { ...order, items: order.items.map(i => ({ ...i, purchasePrice: undefined })) }; expect(salesProfit(supplierOrders([missing],[product],'s'),[],'all',new Date('2026-12-13')).profit).toBeNull(); });
});
describe('supplier report period accounting', () => {
  const bill = entry('bill','invoice',50000,'2026-11-01'); const payment = entry('pay','payment',20000,'2026-12-01');
  it('period payments subtract from earlier bills without losing opening balance', () => expect(supplierReportRows([supplier],[bill,payment],'2026-12-01','2026-12-13')[0]).toMatchObject({ openingBalance: 50000, billed: 0, paid: 20000, balance: 30000 }));
  it('as-of balances exclude later payments and reversals', () => { const reverse = entry('rev','reversal',20000,'2026-12-10',{ reversesId:'pay' }); expect(supplierReportRows([supplier],[bill,payment,reverse],'','2026-12-05')[0].balance).toBe(30000); expect(supplierReportRows([supplier],[bill,payment,reverse],'','2026-12-13')[0]).toMatchObject({ paid: 0, balance: 50000 }); });
  it('reversal in a later period is a negative payment movement with evidence', () => { const r = supplierReportRows([supplier],[bill,payment,entry('rev','reversal',20000,'2026-12-10',{ reversesId:'pay' })],'2026-12-10','2026-12-13')[0]; expect(r).toMatchObject({ openingBalance: 30000, paid: -20000, balance: 50000 }); expect(r.period).toHaveLength(1); });
  it('credits and opening debt are separate from purchases and cash payments', () => expect(supplierReportRows([supplier],[entry('open','opening',1000,'2026-12-01'),entry('credit','credit',200,'2026-12-02')])[0]).toMatchObject({ billed: 0, openingAdded:1000, paid:0, credits:200, balance:800 }));
  it('does not combine currencies or lose financial history for absent suppliers', () => { const rows = supplierReportRows([supplier],[bill,entry('usd','invoice',90,'2026-12-01',{ supplierId:'other', currency:'USD' })]); expect(rows.map(s => [s.currency,s.balance])).toEqual([['PKR',50000],['USD',90]]); });
});
