import { describe, expect, it } from 'vitest';
import { BUSINESS_TYPES, businessCategories, isBusinessUnit } from './businessTypes';
import { planStarterProducts, starterProducts, type StarterDraft } from './starterProducts';

const draft = (overrides: Partial<StarterDraft> = {}): StarterDraft => ({ ...starterProducts('garments')[0], purchasePrice: '500', salePrice: '750', openingStock: '12', ...overrides });
let sequence = 0;
const plan = (drafts: StarterDraft[], existing = []) => planStarterProducts('garments', drafts, existing, () => `test-${++sequence}`, '2027-01-02T00:00:00Z');
describe('Business-specific starter suggestions', () => {
  it.each(BUSINESS_TYPES)('$id offers only its own categories and units, without prices or stock', ({ id }) => {
    const list = starterProducts(id);
    expect(list.length).toBeGreaterThan(0);
    for (const p of list) { expect(isBusinessUnit(id, p.unit)).toBe(true); expect(businessCategories(id)).toContain(p.category); expect(p).not.toHaveProperty('price'); expect(p).not.toHaveProperty('stock'); }
  });
  it('Garments suggests shirts, suits, fabric and shoes, not groceries', () => {
    expect(starterProducts('garments').map(p => p.name)).toEqual(expect.arrayContaining(['Men’s Shirt', 'Stitched Suit', 'Unstitched Fabric', 'Shoes']));
    expect(starterProducts('garments').some(p => p.name === 'Basmati Rice')).toBe(false);
  });
  it('creates only selected products with owner-entered values', () => {
    const [p] = plan([draft()]); expect(p).toMatchObject({ cost: 500, price: 750, stock: 12, unit: 'piece', minStock: 0 });
    expect(plan([draft()])).toHaveLength(1);
  });
  it('requires explicit prices and stock, allowing explicit zero', () => {
    for (const field of ['purchasePrice', 'salePrice', 'openingStock']) expect(() => plan([draft({ [field]: '' })])).toThrow('Enter a valid');
    expect(plan([draft({ purchasePrice: '0', salePrice: '0', openingStock: '0' })])[0].stock).toBe(0);
  });
  it('rejects invalid, negative or nonfinite quantities and prices', () => {
    for (const value of ['-1', 'Infinity', 'NaN', '2abc', '9007199254740992']) expect(() => plan([draft({ openingStock: value })])).toThrow('Enter a valid');
  });
  it('refuses duplicates and preserves existing prices, stock and SKU', () => {
    const existing = plan([draft()]), before = JSON.stringify(existing);
    expect(() => planStarterProducts('garments', [draft({ name: '  MEN’S   SHIRT ' })], existing, () => 'new', 'now')).toThrow('already exists');
    const added = planStarterProducts('garments', [draft({ ...starterProducts('garments')[1] })], existing, () => 'new', 'now');
    expect(added[0].sku).not.toBe(existing[0].sku); expect(JSON.stringify(existing)).toBe(before);
    expect(() => plan([draft(), draft()])).toThrow('already exists');
  });
  it('rejects another business unit or category and an empty selection', () => {
    expect(() => plan([draft({ unit: 'kg' })])).toThrow('does not match');
    expect(() => plan([draft({ category: 'Rice' })])).toThrow('does not match');
    expect(() => plan([])).toThrow('Select at least one');
  });
});