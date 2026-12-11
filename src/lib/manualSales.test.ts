import { describe, expect, it } from 'vitest';
import { buildManualSale, type ManualSaleInput } from './manualSales';

const now = new Date('2026-12-09T08:00:00Z');
const input = (): ManualSaleInput => ({
  lines: [{ id: 'one', name: 'Rice', unit: 'kg', quantity: 0.5, price: 300 }],
  date: '2026-12-08T08:00:00Z', customerName: 'Ali', paymentMethod: 'cash', discount: 0, taxRate: 18, notes: '',
});
describe('manual sale entry', () => {
  it('records manually entered item quantities and prices without a catalog', () => {
    const order = buildManualSale(input(), 'sale', now);
    expect(order.items[0]).toMatchObject({ productName: 'Rice', quantity: 0.5, price: 300, unit: 'kg', total: 150 });
    expect(order.total).toBe(177);
  });
  it('preserves the entered sale date and records the actual edit time', () => {
    const order = buildManualSale(input(), 'sale', now);
    expect(order.createdAt).toBe('2026-12-08T08:00:00.000Z');
    expect(order.updatedAt).toBe('2026-12-09T08:00:00.000Z');
  });
  it('marks credit unpaid rather than claiming payment', () => {
    expect(buildManualSale({ ...input(), paymentMethod: 'credit' }, 'sale', now).paymentStatus).toBe('pending');
  });
  it('calculates discount before tax', () => {
    expect(buildManualSale({ ...input(), discount: 50 }, 'sale', now)).toMatchObject({ subtotal: 150, tax: 18, total: 118 });
  });
  it('rejects empty sales', () => {
    expect(() => buildManualSale({ ...input(), lines: [] }, 'sale', now)).toThrow('Add at least one item');
  });
  it('rejects negative quantity and price', () => {
    for (const patch of [{ quantity: -1 }, { price: -10 }, { quantity: NaN }]) {
      expect(() => buildManualSale({ ...input(), lines: [{ ...input().lines[0], ...patch }] }, 'sale', now)).toThrow('positive');
    }
  });
  it('rejects future dates and discounts above subtotal', () => {
    expect(() => buildManualSale({ ...input(), date: '2027-01-01' }, 'sale', now)).toThrow('future');
    expect(() => buildManualSale({ ...input(), discount: 151 }, 'sale', now)).toThrow('Discount');
  });
});
describe('buildManualSale catalog lines', () => {
  it('keeps the catalog product and a locked budget total', () => {
    const order = buildManualSale({
      lines: [{ id: 'a', name: 'Sugar', quantity: 0.079365, unit: 'kg', price: 1260, productId: 'p1', lockedTotal: 100, soldAs: 'Rs 100' }],
      date: '2024-01-01T10:00', customerName: '', paymentMethod: 'cash', discount: 0, taxRate: 0, notes: '',
    }, 'x', new Date('2024-02-01'));
    expect(order.items[0].productId).toBe('p1');
    expect(order.items[0].total).toBe(100);
    expect(order.total).toBe(100);
  });
});

describe('manual partial payments', () => {
  it('receives 400 on a 600 bill with 200 receivable', () => {
    const o = buildManualSale({ ...input(), lines:[{ id:'one', name:'Rice', unit:'kg', quantity:2, price:300 }], taxRate:0, receivedAmount:400 }, 'sale', now);
    expect(o).toMatchObject({ total:600, paidAmount:400, dueAmount:200, paymentStatus:'partial' });
  });
  it('requires a customer for an unpaid balance', () => expect(() => buildManualSale({ ...input(), customerName:'', receivedAmount:0 }, 'sale', now)).toThrow('customer'));
});
