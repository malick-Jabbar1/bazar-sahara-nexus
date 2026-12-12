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
export function generateInternalBarcode(used: Set<string>, random: () => number = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, gs1Prefix = ''): string {
  const prefix = gs1Prefix.trim();
  if (prefix && !validGs1Prefix(prefix)) throw new Error('GS1 company prefix must be 6–11 digits.');
  const start = prefix || '20', free = 12 - start.length;
  for (let attempt = 0; attempt < 100; attempt++) {
    const payload = start + String(Math.floor(random() * 10 ** free)).padStart(free, '0');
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

/** A GS1 company prefix issued by GS1 (e.g. GS1 Pakistan) makes generated codes worldwide GTINs. */
export function validGs1Prefix(prefix: string): boolean { return /^\d{6,11}$/.test(prefix) && !/^2/.test(prefix); }
/** Plain text any phone camera shows without an app. */
export function customerQrText(i: { brand: string; name: string; soldAs: string; price: string; mfg?: string; exp?: string; barcode: string }): string {
  return [i.brand, i.name, `${i.soldAs} - ${i.price}`, i.mfg && `MFG: ${i.mfg}`, i.exp && `EXP: ${i.exp}`, `EAN: ${i.barcode}`].filter(Boolean).join('\n');
}
/** Scans of the sticker QR resolve to its EAN line. */
export function scannedCode(raw: string): string { return raw.match(/EAN:\s*(\d{8,14})/)?.[1] ?? raw.trim(); }
/** How many labels fit on an A4 sheet with 5 mm margins and 2 mm gaps. */
export function stickersPerA4(width: number, height: number) {
  const cols = Math.floor((200 + 2) / (width + 2)), rows = Math.floor((287 + 2) / (height + 2));
  return { cols, rows, perPage: cols * rows };
}
