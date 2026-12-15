import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { receivableStorage } from './receivableStorage';
import { orderStorage } from './storage';
import { financialArchive } from './financialArchive';
import type { Order } from '@/types';
const makeOrder = (): Order => ({ id:'one', orderNumber:'ORD-1', customerId:'ali', customerName:'Ali', items:[], subtotal:600, total:600, tax:0, discount:0, paymentMethod:'cash', paymentStatus:'partial', paidAmount:400, dueAmount:200, status:'confirmed', createdAt:'2026-12-09T12:00:00Z', updatedAt:'2026-12-09T12:00:00Z' });
const input = () => ({ customerKey:'ali', customerName:'Ali', amount:200, method:'easypaisa', receivedAt:'2026-12-10T12:00:00Z' });
beforeEach(() => { localStorage.clear(); vi.restoreAllMocks(); });
describe('receivable payment storage', () => {
  it('persists payment and clears the associated order', () => { orderStorage.save([makeOrder()]); receivableStorage.receive(input(), 'payment1'); expect(receivableStorage.getAll()[0].amount).toBe(200); expect(orderStorage.getAll()[0]).toMatchObject({ paidAmount:600, dueAmount:0, paymentStatus:'paid' }); });
  it('rejects a repeated payment ID', () => { orderStorage.save([makeOrder()]); receivableStorage.receive(input(), 'payment1'); expect(() => receivableStorage.receive(input(), 'payment1')).toThrow('already'); expect(receivableStorage.getAll()).toHaveLength(1); });
  it('repeated synchronization never duplicates a payment', () => { orderStorage.save([makeOrder()]); const p=receivableStorage.receive(input(), 'payment1'); receivableStorage.merge([p]); receivableStorage.merge([p]); expect(receivableStorage.getAll()).toHaveLength(1); });
  it('rolls payment history back if bills cannot be saved', () => { orderStorage.save([makeOrder()]); vi.spyOn(orderStorage, 'save').mockReturnValue(false); expect(() => receivableStorage.receive(input(), 'payment1')).toThrow('not been recorded'); expect(receivableStorage.getAll()).toHaveLength(0); });
  it('deleting sales history does not cancel the remaining 200 debt', () => { orderStorage.save([makeOrder()]); expect(orderStorage.delete('one')).toBe(true); expect(orderStorage.getAll()).toHaveLength(0); expect(receivableStorage.getOrders()[0].dueAmount).toBe(200); });
  it('can settle an archived bill without restoring deleted sales history', () => { orderStorage.save([makeOrder()]); orderStorage.delete('one'); receivableStorage.receive(input(), 'payment1'); expect(orderStorage.getAll()).toHaveLength(0); expect(financialArchive.getAll()[0]).toMatchObject({ dueAmount:0, paymentStatus:'paid' }); });
});
