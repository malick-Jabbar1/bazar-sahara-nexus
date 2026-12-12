import type { Product } from '@/types';
import { parseManualQuantity } from './manualQuantityParser';
import { roundMoney, type UnitConversionSettings } from './unitConversions';

export interface BarcodePack { barcode: string; quantity: number; soldAs: string }
export function eanCheckDigit(payload: string): string {
  if (!/^\d{12}$/.test(payload)) throw new Error('EAN-13 needs 12 digits before its check digit.');
  const sum = [...payload].reduce((n, d, i) => n + Number(d) * (i % 2 ? 3 : 1), 0);
  return String((10 - sum % 10) % 10);
}
export function validEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && eanCheckDigit(code.slice(0, 12)) === code[12];
}
export function allBarcodes(products: Product[]): Set<string> {
  return new Set(products.flatMap(p => [p.barcode, ...(p.barcodePacks ?? []).map(b => b.barcode)]).filter(Boolean));
}
/** Internal restricted-circulation identifier, not a globally allocated GS1 GTIN. */
export function generateInternalBarcode(used: Set<string>, random: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    const payload = '20' + String(Math.floor(random() * 1e10)).padStart(10, '0');
    const code = payload + eanCheckDigit(payload);
    if (!used.has(code)) return code;
  }
  throw new Error('Could not generate a unique barcode. Try again.');
}
export function labelQuantity(text: string, product: Product, conversions: UnitConversionSettings) {
  const parsed = parseManualQuantity(text, product, conversions);
  if (!parsed.ok || !parsed.value || parsed.value.mode === 'budget') throw new Error(parsed.error ?? 'Enter a pack quantity, not a money amount.');
  return { quantity: parsed.value.quantity, soldAs: parsed.value.soldAs ?? text.trim(), total: roundMoney(parsed.value.quantity * product.price) };
}
export function resolveBarcode(code: string, products: Product[]): { product: Product; quantity: number; soldAs?: string } | undefined {
  const matches = products.flatMap(product => {
    const pack = product.barcodePacks?.find(b => b.barcode === code);
    return pack ? [{ product, quantity: pack.quantity, soldAs: pack.soldAs }] : product.barcode === code || product.sku === code ? [{ product, quantity: 1, soldAs: undefined }] : [];
  });
  // Never silently choose between duplicate identifiers.
  return matches.length === 1 ? matches[0] : undefined;
}
