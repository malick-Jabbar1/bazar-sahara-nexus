import { describe, expect, it } from 'vitest';
import { parseVoiceProductDraft as parse, voiceProductPatch } from './voiceProductDraft';
const categories = ['Cooking Oil & Ghee','Rice','Other'];
describe('reviewed voice product drafts', () => {
  it('extracts named English fields without saving or guessing missing fields', () => {expect(parse('Name Sultan Oil, unit kg, sale price 500, purchase price 450, stock 32, pack size 16',categories)).toEqual({draft:{name:'Sultan Oil',unit:'kg',price:500,cost:450,stock:32,packSize:16},warnings:[]});});
  it('keeps Urdu product names and reads Urdu numbers and digits', () => {const r=parse('نام چینی، یونٹ کلو، قیمت ۱۵۰، اسٹاک بیس',categories);expect(r.draft).toEqual({name:'چینی',nameUr:'چینی',unit:'kg',price:150,stock:20});expect(r.warnings).toEqual([]);});
  it('only accepts exact category choices', () => {expect(parse('Name Oil, category Cooking Oil & Ghee',categories).draft.category).toBe('Cooking Oil & Ghee');const r=parse('Name Oil, category Unknown',categories);expect(r.draft.category).toBeUndefined();expect(r.warnings.length).toBe(1);});
  it('rejects conflicting repeated prices rather than choosing one', () => {const r=parse('name Oil, price 500, price 600',categories);expect(r.draft.price).toBeUndefined();expect(r.warnings).toContain('Repeated price; enter it manually.');});
  it('never converts missing-unit stock or guesses pack conversions', () => {expect(parse('stock 5 kg',categories).draft.stock).toBeUndefined();expect(parse('unit kg, stock 2 cartons',categories).draft.stock).toBeUndefined();});
  it('converts explicit stock quantities through shared unit settings', () => {expect(parse('unit kg, stock 1000 gram',categories).draft.stock).toBe(1);});
  it('rejects negative, zero price and unclear numbers', () => {for (const v of ['-5','0','two hundred']) expect(parse(`price ${v}`,categories).draft.price).toBeUndefined();expect(parse('stock 0',categories).draft.stock).toBe(0);});
  it('preserves SKUs, barcodes and extra Urdu names as spoken strings', () => {expect(parse('name Sugar, urdu name چینی, sku S-1, barcode 00123',categories).draft).toMatchObject({name:'Sugar',nameUr:'چینی',sku:'S-1',barcode:'00123'});});
  it('keeps missing prices and stock absent, not zero defaults', () => {expect(parse('Rice',categories).draft).toEqual({name:'Rice'});});
  it('preserves an existing primary name on a translation-only draft', () => {expect(voiceProductPatch({nameUr:'چینی'},'Sugar')).toEqual({nameUr:'چینی'});});
  it('uses an Urdu name as fallback only for an unnamed new product', () => {expect(voiceProductPatch({nameUr:'چینی'},'')).toEqual({nameUr:'چینی',name:'چینی'});});
  it('supports grouped digits and English number words', () => {expect(parse('name Rice, price 1,500, stock five',categories).draft).toMatchObject({price:1500,stock:5});});
});
