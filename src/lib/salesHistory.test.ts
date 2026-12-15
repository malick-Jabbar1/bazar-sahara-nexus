import { storeDeviceStorage as localStorage, setActiveStoreId } from "@/lib/storeDeviceStorage";
setActiveStoreId("unit-test-store");
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildManualSale } from './manualSales';
import { orderStorage, storage, tombstones } from './storage';

const order = (id: string) => buildManualSale({
  lines: [{ id: 'line', name: 'Tea', quantity: 2, price: 100, unit: 'packet' }],
  date: '2026-01-01T00:00:00Z', customerName: '', paymentMethod: 'cash',
  discount: 0, taxRate: 0, notes: '',
}, id, new Date('2026-12-09T08:00:00Z'));

describe('sales history persistence and deletion', () => {
  beforeEach(() => { vi.restoreAllMocks(); localStorage.clear(); });

  it('persists a manually added sale for history readback', () => {
    expect(orderStorage.save([order('manual-sale')])).toBe(true);
    expect(orderStorage.getAll()[0]).toMatchObject({ id: 'manual-sale', total: 200 });
  });

  it('deletes only the selected sale and prevents peer resurrection', () => {
    orderStorage.save([order('delete-me'), order('keep-me')]);
    localStorage.setItem('bazar-sahara-products', '[{"id":"tea","stock":20}]');
    localStorage.setItem('customer_loyalty', '{"points":100}');
    expect(orderStorage.delete('delete-me')).toBe(true);
    expect(orderStorage.getAll().map(item => item.id)).toEqual(['keep-me']);
    expect(tombstones.has('delete-me')).toBe(true);
    expect(tombstones.filterDeleted([order('delete-me'), order('keep-me')]).map(item => item.id)).toEqual(['keep-me']);
    expect(localStorage.getItem('bazar-sahara-products')).toBe('[{"id":"tea","stock":20}]');
    expect(localStorage.getItem('customer_loyalty')).toBe('{"points":100}');
  });

  it('does not claim deletion when the order write fails', () => {
    orderStorage.save([order('keep-me')]);
    vi.spyOn(orderStorage, 'save').mockReturnValue(false);
    expect(orderStorage.delete('keep-me')).toBe(false);
    expect(orderStorage.getAll()).toHaveLength(1);
    expect(tombstones.has('keep-me')).toBe(false);
  });

  it('restores the order if saving its deletion tombstone fails', () => {
    orderStorage.save([order('keep-me')]);
    const originalSet = storage.set;
    vi.spyOn(storage, 'set').mockImplementation((key, value) => key === 'bazar-sahara-deletions' ? false : originalSet(key, value));
    expect(orderStorage.delete('keep-me')).toBe(false);
    expect(orderStorage.getAll()[0].id).toBe('keep-me');
  });
});