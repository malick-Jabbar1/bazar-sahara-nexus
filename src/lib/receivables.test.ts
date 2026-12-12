import { describe, expect, it } from 'vitest';
import type { Order, Product } from '@/types';
import { allocatePayment, buildLedger, customerKey, orderDue, settlePayment, summarizeReceivables, broadMethod, collectionsReport } from './receivables';
import { parseManualQuantity } from './manualQuantityParser';
const order = (patch: Partial<Order> = {}): Order => ({ id: 'one', orderNumber: 'ORD-1', customerId: 'ali', customerName: 'Ali', items: [], subtotal: 600, tax: 0, discount: 0, total: 600, status: 'confirmed', paymentStatus: 'partial', paymentMethod: 'cash', paidAmount: 400, dueAmount: 200, createdAt: '2026-12-09T12:00:00Z', updatedAt: '2026-12-09T12:00:00Z', ...patch });
describe('Receivable Amount calculations', () => {
  it('records 400 received from 600 as partial with 200 due', () => expect(settlePayment(600, 400)).toEqual({ paidAmount: 400, dueAmount: 200, paymentStatus: 'partial' }));
  it('marks 600 received as paid with no due', () => expect(settlePayment(600, 600)).toEqual({ paidAmount: 600, dueAmount: 0, paymentStatus: 'paid' }));
  it('marks nothing received as pending with 600 due', () => expect(settlePayment(600, 0)).toEqual({ paidAmount: 0, dueAmount: 600, paymentStatus: 'pending' }));
  it('rejects overpayments and negative receipts', () => { expect(() => settlePayment(600, 601)).toThrow('more'); expect(() => settlePayment(600, -1)).toThrow('negative'); });
  it('collecting the remaining 200 clears the bill', () => expect(allocatePayment([order()], 'ali', 200).updates[0].changes).toEqual({ paidAmount: 600, dueAmount: 0, paymentStatus: 'paid' }));
  it('collecting 100 leaves 100 due', () => expect(allocatePayment([order()], 'ali', 100)).toMatchObject({ remaining: 100, updates: [{ changes: { paidAmount: 500, dueAmount: 100, paymentStatus: 'partial' } }] }));
  it('allocates oldest bills first without paying another customer', () => {
    const result = allocatePayment([order({ id:'two', orderNumber:'ORD-2', createdAt:'2026-12-10T10:00:00Z' }), order({ customerId:'bob', id:'bob' }), order()], 'ali', 300);
    expect(result.allocations).toEqual([{ orderId:'one', orderNumber:'ORD-1', amount:200 }, { orderId:'two', orderNumber:'ORD-2', amount:100 }]);
  });
  it('cannot collect more than the debt', () => expect(() => allocatePayment([order()], 'ali', 201)).toThrow('more'));
  it('never collects a cancelled or refunded bill', () => { expect(orderDue(order({ status:'cancelled' }))).toBe(0); expect(orderDue(order({ paymentStatus:'refunded' }))).toBe(0); });
  it('summary separates 600 billed from 400 received and 200 due', () => expect(summarizeReceivables([order()])[0]).toMatchObject({ billed:600, received:400, due:200 }));
  it('uses customer IDs or stable names with phones, not anonymous walk-ins', () => { expect(customerKey(order())).toBe('ali'); expect(customerKey(order({ customerId:undefined, customerName:undefined }))).toBeNull(); });
  it('ledger does not double count the later collection as money received at sale', () => {
    const bill = order({ paidAmount:600, dueAmount:0, paymentStatus:'paid' });
    const entries = buildLedger([bill], [{ id:'p', customerKey:'ali', customerName:'Ali', amount:200, method:'jazzcash', receivedAt:'2026-12-10T12:00:00Z', allocations:[{ orderId:'one', orderNumber:'ORD-1', amount:200 }] }], 'ali');
    expect(entries.map(e => e.balance)).toEqual([600, 200, 0]); expect(entries.map(e => e.credit)).toEqual([0,400,200]);
  });
  it('maps wallets and international methods without treating them as cash', () => { expect(broadMethod('jazzcash')).toBe('mobile'); expect(broadMethod('easypaisa')).toBe('mobile'); expect(broadMethod('sepa')).toBe('bank'); });
});
describe('POS smart table quantity calculations', () => {
  it('130 gm at 1200 per kg calculates 156', () => expect(parseManualQuantity('130 gm', { unit:'kg', price:1200 }).value).toMatchObject({ quantity:0.13, total:156 }));
  it('100 amount at 170 per kg locks 100 and back-calculates quantity', () => expect(parseManualQuantity('Rs 100', { unit:'kg', price:170 }).value).toMatchObject({ quantity:0.588235, total:100 }));
  it('3 eggs priced at 360 per dozen calculates 90', () => expect(parseManualQuantity('3 pcs', { unit:'dozen', price:360 }).value).toMatchObject({ quantity:0.25, total:90 }));
});

it('cash reporting counts 400 cash and 200 later JazzCash without duplicating 600 revenue', () => {
  const p = { id:'p', customerKey:'ali', customerName:'Ali', amount:200, method:'jazzcash', receivedAt:'2026-12-10T12:00:00Z', allocations:[{ orderId:'one', orderNumber:'ORD-1', amount:200 }] };
  const result = collectionsReport([order({ paymentStatus:'paid', paidAmount:600, dueAmount:0 })], [p], () => true);
  expect(result).toMatchObject({ sales:600, atSaleReceived:400, laterCollections:200, cashReceived:400, digitalReceived:200, totalReceived:600 });
});
