import { describe, expect, it } from 'vitest';
import type { Product } from '@/types';
import { ALL_PRODUCT_UNITS, BUSINESS_TYPES, businessCategories, businessUnits, normalizeBusinessType, traditionalUnits, unitOptions, unitProblem } from './businessTypes';
import { saleQuantityPresets } from './saleMode';
import { parseManualQuantity } from './manualQuantityParser';
import { convertQuantity } from './unitConversions';
import { planProductCsvUpdates } from './productCsvUpdates';
import { parseVoiceProductDraft } from './voiceProductDraft';

const values = (type: Parameters<typeof unitOptions>[0], saved?: string) => unitOptions(type, saved).map(o => o.value);
describe('business type units', () => {
  it('shows only the chosen business units', () => {
    expect(values('bakery')).toEqual(['kg', 'gram', 'pound', 'piece', 'dozen', 'box', 'packet', 'plate', 'serving']);
    expect(values('garments')).toEqual(['piece', 'pair', 'set', 'dozen', 'meter', 'yard', 'bundle', 'box']);
    expect(values('pharmacy')).toEqual(['strip', 'tablet', 'capsule', 'bottle', 'ml', 'box', 'packet', 'piece']);
    expect(values('garments')).not.toContain('kg');
    expect(values('karyana')).toEqual(['kg', 'gram', 'liter', 'piece', 'dozen', 'packet', 'box', 'carton']);
  });
  it('keeps a saved product unit selectable without adding other units', () => {
    expect(values('garments', 'kg')).toEqual(['kg', ...businessUnits('garments')]);
    expect(values('garments', 'nonsense')).toEqual(businessUnits('garments'));
  });
  it('treats existing and unknown stores as Karyana', () => {
    expect(normalizeBusinessType(undefined)).toBe('karyana');
    expect(normalizeBusinessType('spaceship')).toBe('karyana');
    expect(normalizeBusinessType('bakery')).toBe('bakery');
  });
  it('offers man, pao and chhatak only to Karyana, and man to Wholesale', () => {
    expect(traditionalUnits('karyana')).toEqual(['maund', 'pao', 'chhatak']);
    expect(traditionalUnits('wholesale')).toEqual(['maund']);
    for (const t of BUSINESS_TYPES.filter(b => !['karyana', 'wholesale'].includes(b.id))) expect(traditionalUnits(t.id)).toEqual([]);
    expect(saleQuantityPresets({ unit: 'kg' }, 'retail', 'karyana')).toContain('1 pao');
    expect(saleQuantityPresets({ unit: 'kg' }, 'retail', 'bakery')).toEqual(['250 g', '500 g', '1 kg']);
    expect(saleQuantityPresets({ unit: 'kg' }, 'wholesale', 'hardware')).toEqual(['10 kg', '25 kg']);
    expect(saleQuantityPresets({ unit: 'piece' }, 'retail', 'pharmacy')).toEqual(['1', '2 pcs', '5 pcs']);
  });
  it('every unit list uses known units and every shortcut is readable by the quantity parser', () => {
    for (const { id } of BUSINESS_TYPES) {
      expect(businessCategories(id).length).toBeGreaterThan(0);
      for (const unit of businessUnits(id)) {
        expect(ALL_PRODUCT_UNITS).toContain(unit);
        for (const mode of ['retail', 'wholesale'] as const) for (const packSize of [undefined, 10])
          for (const q of saleQuantityPresets({ unit, packSize }, mode, id))
            expect(parseManualQuantity(q, { unit, price: 10, packSize }).ok, `${id} ${unit} ${mode} ${q}`).toBe(true);
      }
    }
  });
  it('converts the new measured units exactly and never guesses counted ones', () => {
    expect(convertQuantity(500, 'ml', 'liter')).toBe(0.5);
    expect(convertQuantity(1, 'pound', 'kg')).toBeCloseTo(0.45359237, 8);
    expect(convertQuantity(3, 'foot', 'yard')).toBeCloseTo(1, 9);
    expect(convertQuantity(1, 'yard', 'meter')).toBeCloseTo(0.9144, 9);
    expect(convertQuantity(1, 'pair', 'piece')).toBeUndefined();
    expect(convertQuantity(1, 'liter', 'kg')).toBeUndefined();
  });
  it('sells strips from the tablet pack size and whole tablets only', () => {
    const tablet = { unit: 'tablet', price: 5, packSize: 10 } as Pick<Product, 'unit' | 'price' | 'packSize'>;
    expect(parseManualQuantity('2 strip', tablet).value).toMatchObject({ quantity: 20, total: 100 });
    expect(parseManualQuantity('2 strip', { ...tablet, packSize: undefined }).ok).toBe(false);
    expect(parseManualQuantity('1.5', tablet).ok).toBe(false);
    expect(parseManualQuantity('250 ml', { unit: 'liter', price: 400 }).value).toMatchObject({ quantity: 0.25, total: 100 });
    expect(parseManualQuantity('2 pair', { unit: 'piece', price: 100 }).ok).toBe(false);
  });
  it('refuses a unit from another business in file updates but keeps the saved unit', () => {
    const product = { id: 'p', sku: 'S1', name: 'Shirt', unit: 'kg' } as Product;
    const row = (unit: Product['unit']) => [{ rowNumber: 2, sku: 'S1', updates: { unit }, errors: [] }];
    expect(planProductCsvUpdates(row('liter'), [product], 'garments')[0].status).toBe('invalid');
    expect(planProductCsvUpdates(row('kg'), [product], 'garments')[0].status).toBe('update');
    expect(planProductCsvUpdates(row('pair'), [product], 'garments')[0].status).toBe('update');
    expect(unitProblem('garments', 'liter')).toContain('Garments / Shoes');
  });
  it('voice product drafts leave the unit blank when it is not a unit of this business', () => {
    expect(parseVoiceProductDraft('name Shirt unit kg price 500', [], 'garments').draft.unit).toBeUndefined();
    expect(parseVoiceProductDraft('name Shirt unit pair price 500', [], 'garments').draft.unit).toBe('pair');
    expect(parseVoiceProductDraft('name Sugar unit kg price 150', []).draft.unit).toBe('kg');
  });
});
