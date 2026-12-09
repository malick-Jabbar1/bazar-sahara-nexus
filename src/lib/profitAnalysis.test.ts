import { describe, expect, it } from 'vitest';
import { catalogProfit, inProfitPeriod, productMargin, purchaseTotals, salesProfit } from './profitAnalysis';
import { buildManualSale } from './manualSales';
import type { Product, Return } from '@/types';
const now = new Date('2026-12-09T12:00:00Z');
const sale = () => ({ ...buildManualSale({ lines: [{ id: 'rice', name: 'Rice', quantity: 2, price: 100, unit: 'kg' }], date: '2026-12-09T08:00:00Z', paymentMethod: 'cash', customerName: '', discount: 20, taxRate: 18, notes: '' }, 'sale', now), items: [{ productId: 'rice', productName: 'Rice', quantity: 2, price: 100, total: 200, purchasePrice: 60 }] });
const returned = (quantity = 1): Return => ({ id: 'ret', returnNumber: 'RET', orderId: 'sale', orderNumber: 'MAN-sale', customerName: '', items: [{ productId: 'rice', productName: 'Rice', quantity, price: 100, total: quantity * 100 }], reason: 'Returned', refundAmount: 106.2, refundMethod: 'cash', status: 'approved', createdAt: '2026-12-09T10:00:00Z' });
describe('purchase order tax', () => {
  it('defaults optional tax to zero', () => expect(purchaseTotals(1000)).toEqual({ subtotal: 1000, tax: 0, total: 1000 }));
  it('accepts a custom 18 percent tax', () => expect(purchaseTotals(1000, 18)).toEqual({ subtotal: 1000, tax: 180, total: 1180 }));
  it('accepts fractional rates and rates above 100', () => { expect(purchaseTotals(1000, 2.5).tax).toBe(25); expect(purchaseTotals(1000, 125).total).toBe(2250); });
  it('rejects invalid or negative tax', () => { for (const rate of [-1, NaN, Infinity]) expect(() => purchaseTotals(100, rate)).toThrow(); });
});
describe('catalog profit', () => {
  it('uses sale minus purchase price and margin on sale price', () => expect(productMargin(200, 150)).toEqual({ profit: 50, margin: 25 }));
  it('shows negative unit profit and avoids undefined zero-price division', () => { expect(productMargin(100, 120)).toEqual({ profit: -20, margin: -20 }); expect(productMargin(0, 50)).toEqual({ profit: -50, margin: null }); });
  it('weights inventory profit by on-hand quantity', () => {
    expect(catalogProfit([{ price: 200, cost: 150, stock: 2 }, { price: 100, cost: 50, stock: 0 }] as Product[])).toEqual({ cost: 300, retail: 400, profit: 100, margin: 25 });
  });
});
describe('historical gross profit', () => {
  it('excludes tax and deducts discounts while using recorded purchase prices', () => {
    expect(salesProfit([sale()], [], 'all', now)).toMatchObject({ revenue: 180, cogs: 120, profit: 60, unknownLines: 0 });
  });
  it('does not invent purchase costs for historical or manual sales', () => {
    const order = sale(); delete (order.items[0] as { purchasePrice?: number }).purchasePrice;
    expect(salesProfit([order], [], 'all', now)).toMatchObject({ revenue: 180, cogs: 0, profit: null, margin: null, unknownLines: 1 });
  });
  it('treats a recorded zero cost as known', () => {
    const order = sale(); order.items[0].purchasePrice = 0;
    expect(salesProfit([order], [], 'all', now).profit).toBe(180);
  });
  it('excludes drafts, pending, cancelled and fully refunded sales', () => {
    const order = sale();
    expect(salesProfit([{ ...order, status: 'draft' }, { ...order, status: 'pending' }, { ...order, status: 'cancelled' }, { ...order, paymentStatus: 'refunded' }], [], 'all', now).revenue).toBe(0);
  });
  it('includes confirmed credit sales on an accrual basis', () => expect(salesProfit([{ ...sale(), paymentStatus: 'pending', paymentMethod: 'credit' }], [], 'all', now).profit).toBe(60));
  it('deducts approved returned quantities and reverses their original cost', () => expect(salesProfit([sale()], [returned()], 'all', now)).toMatchObject({ revenue: 90, cogs: 60, profit: 30 }));
  it('does not deduct pending returns or more than the sold quantity', () => {
    expect(salesProfit([sale()], [{ ...returned(), status: 'pending' }], 'all', now).profit).toBe(60);
    expect(salesProfit([sale()], [returned(2), { ...returned(2), id: 'ret2' }], 'all', now)).toMatchObject({ revenue: 0, cogs: 0, profit: 0 });
  });
  it('records a return in its own period even when the original sale predates it', () => {
    expect(salesProfit([{ ...sale(), createdAt: '2026-11-01T08:00:00Z' }], [returned()], 'today', now)).toMatchObject({ revenue: -90, cogs: -60, profit: -30 });
  });
  it('filters today, inclusive 7/30 days, this month and future entries', () => {
    expect(inProfitPeriod('2026-12-03T08:00:00Z', '7d', now)).toBe(true);
    expect(inProfitPeriod('2026-12-02T08:00:00Z', '7d', now)).toBe(false);
    expect(inProfitPeriod('2026-11-10T08:00:00Z', '30d', now)).toBe(true);
    expect(inProfitPeriod('2026-11-09T08:00:00Z', '30d', now)).toBe(false);
    expect(inProfitPeriod('2026-12-01T08:00:00Z', 'month', now)).toBe(true);
    expect(inProfitPeriod('2026-11-30T08:00:00Z', 'month', now)).toBe(false);
    expect(inProfitPeriod('2026-12-08T08:00:00Z', 'today', now)).toBe(false);
    expect(inProfitPeriod('2026-12-10T08:00:00Z', 'all', now)).toBe(false);
  });
});
