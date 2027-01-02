import type { Product } from '@/types';
import { normalizeVoiceNumbers } from './voiceBilling';
import { convertQuantity, DEFAULT_UNIT_CONVERSIONS, normalizeSpokenUnit } from './unitConversions';
import { businessLabel, isBusinessUnit, type BusinessType } from './businessTypes';
export type VoiceProductDraft = Partial<Pick<Product, 'name' | 'category' | 'unit' | 'price' | 'cost' | 'stock' | 'packSize' | 'sku' | 'barcode'>> & { nameUr?: string };
const LABELS: Record<string, keyof VoiceProductDraft> = {
  'product name': 'name', name: 'name', product: 'name', 'نام': 'name', 'پروڈکٹ': 'name',
  'urdu name': 'nameUr', 'اردو نام': 'nameUr',
  'purchase price': 'cost', 'cost price': 'cost', cost: 'cost', 'خرید قیمت': 'cost', 'قیمت خرید': 'cost',
  'sale price': 'price', 'selling price': 'price', price: 'price', rate: 'price', 'فروخت قیمت': 'price', 'قیمت فروخت': 'price', 'قیمت': 'price', 'ریٹ': 'price',
  'current stock': 'stock', stock: 'stock', 'اسٹاک': 'stock', 'سٹاک': 'stock',
  'pack size': 'packSize', 'carton size': 'packSize', 'پیک سائز': 'packSize',
  unit: 'unit', 'یونٹ': 'unit', category: 'category', 'کیٹیگری': 'category', sku: 'sku', barcode: 'barcode', 'بارکوڈ': 'barcode',
};
const units: Record<string, Product['unit']> = { 'کلو': 'kg', 'کلوگرام': 'kg', 'گرام': 'gram', 'لیٹر': 'liter', 'عدد': 'piece', 'پیس': 'piece', 'درجن': 'dozen', 'پیکٹ': 'packet', 'ڈبہ': 'box', 'کارٹن': 'carton', 'میٹر': 'meter', 'پاؤنڈ': 'pound', 'فٹ': 'foot', 'گز': 'yard', 'پلیٹ': 'plate', 'کپ': 'cup', 'بوتل': 'bottle', 'پتہ': 'strip', 'گولی': 'tablet', 'کیپسول': 'capsule', 'جوڑا': 'pair', 'سیٹ': 'set', 'بنڈل': 'bundle', 'رول': 'roll' };
const clean = (s: string) => s.replace(/^[\s:،,;؛]+|[\s:،,;؛]+$/g, '').replace(/^(is|ہے)\s+/i, '').trim();
/** Deterministic field extraction: never guesses a supplier, a category, missing prices or stock. */
export function parseVoiceProductDraft(text: string, categories: string[], business?: BusinessType): { draft: VoiceProductDraft; warnings: string[] } {
  const draft: VoiceProductDraft = {}, warnings: string[] = [];
  if (!text.trim()) return { draft, warnings: ['Speak or type product details first.'] };
  const labels = Object.keys(LABELS).sort((a,b) => b.length-a.length).join('|');
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${labels})(?=$|[^\\p{L}\\p{N}])`, 'giu');
  const found = [...text.matchAll(re)];
  const fields = found.map((m,i) => ({ key: LABELS[m[2].toLowerCase()], value: clean(text.slice(m.index! + m[0].length, found[i+1]?.index ?? text.length)) }));
  const prefix = clean(text.slice(0, found[0]?.index ?? text.length)).replace(/^(?:add(?:\s+(?:new\s+)?product)?|نئی پروڈکٹ)\s+/i, '');
  if (prefix) fields.unshift({ key: 'name', value: prefix });
  for (const {key, value} of fields.filter(f => f.key === 'unit')) {
    const u = units[value.trim()] ?? normalizeSpokenUnit(value);
    if (u && !['maund','pao','chhatak'].includes(u) && business && !isBusinessUnit(business, u)) warnings.push(`${u} is not a ${businessLabel(business)} unit. Choose the unit manually.`);
    else if (u && !['maund','pao','chhatak'].includes(u)) draft.unit = u as Product['unit'];
    else warnings.push(`Unit not recognized: ${value}. Choose it manually.`);
  }
  const seen = new Set<string>();
  for (const {key, value} of fields) {
    if (seen.has(key)) { delete draft[key]; warnings.push(`Repeated ${key}; enter it manually.`); continue; }
    seen.add(key);
    if (!value) { warnings.push(`No value for ${key}.`); continue; }
    if (key === 'unit') continue;
    if (key === 'name' || key === 'nameUr' || key === 'sku' || key === 'barcode') { draft[key] = value; continue; }
    if (key === 'category') { const match = categories.find(c => c.toLowerCase() === value.toLowerCase()); if (match) draft.category = match; else warnings.push(`Choose a category manually: ${value}.`); continue; }
    let normalized = normalizeVoiceNumbers(value.replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, "")).replace(/\b(?:rs\.?|pkr|rupees?|rupay|rupaye)\b/gi, '').replace(/روپے|روپیہ/g, '').trim();
    normalized = normalized.replace(/(?<=\d),(?=\d{3}(?:\D|$))/g, '');
    const numeric = normalized.match(/^(\d+(?:\.\d+)?)(?:\s+(.+))?$/);
    if (!numeric) { warnings.push(`Could not read ${key}: ${value}. Enter it manually.`); continue; }
    let n = Number(numeric[1]);
    const suffix = numeric[2]?.trim();
    if (suffix) {
      const from = units[suffix] ?? normalizeSpokenUnit(suffix);
      if ((key !== 'stock' && key !== 'packSize') || !from || !draft.unit) { warnings.push(`Specify ${key} in the chosen base unit; no unit was guessed.`); continue; }
      const q = convertQuantity(n, from, draft.unit, DEFAULT_UNIT_CONVERSIONS);
      if (q === undefined) { warnings.push(`Cannot convert ${value} to ${draft.unit}.`); continue; }
      n = q;
    }
    if (!Number.isFinite(n) || n > 1_000_000_000 || (key === 'price' || key === 'packSize' ? n <= 0 : n < 0)) { warnings.push(`Invalid ${key}. Enter it manually.`); continue; }
    draft[key] = n;
  }
  if (draft.name && /[\u0600-\u06ff]/.test(draft.name) && !draft.nameUr) draft.nameUr = draft.name;
  if (Object.keys(draft).length === 0) warnings.push('No usable fields found. Edit the transcript or fill the form manually.');
  return { draft, warnings };
}
/** A translation-only draft must not replace an existing primary name. */
export function voiceProductPatch(draft: VoiceProductDraft, primaryName: string): VoiceProductDraft {
  return draft.nameUr && !draft.name && !primaryName.trim() ? { ...draft, name: draft.nameUr } : { ...draft };
}
