import type { Product } from '@/types';
import { parseManualQuantity } from './manualQuantityParser';
import { DEFAULT_UNIT_CONVERSIONS, type UnitConversionSettings } from './unitConversions';
export type SaleMode = 'retail' | 'wholesale';
export function saleQuantityPresets(product: Pick<Product, 'unit' | 'packSize'>, mode: SaleMode): string[] {
  if (mode === 'retail') {
    if (product.unit === 'kg' || product.unit === 'gram') return ['100 g', '1 pao', '1 kg'];
    if (product.unit === 'liter') return ['0.5 liter', '1 liter', '2 liter'];
    if (product.unit === 'meter') return ['1 meter', '2 meter', '5 meter'];
    return product.unit === 'piece' ? ['1', '3 pcs', '1 dozen'] : ['1', '3', '6'];
  }
  const pack = product.packSize && Number.isFinite(product.packSize) && product.packSize > 0 && !['packet','box','carton'].includes(product.unit) ? ['1 pack', '2 pack'] : [];
  if (product.unit === 'kg' || product.unit === 'gram') return [...pack, '10 kg', '1 man'].slice(0, 3);
  if (product.unit === 'liter') return [...pack, '10 liter', '20 liter'].slice(0, 3);
  if (product.unit === 'meter') return [...pack, '10 meter', '20 meter'].slice(0, 3);
  if (product.unit === 'piece') return [...pack, '1 dozen', '2 dozen'].slice(0, 3);
  return ['1', '5', '10'].map(n => `${n} ${product.unit}`);
}
/** Existing cart lines are never changed by a mode switch. New additions use the same parser as typed Qty. */
export function defaultSaleQuantity(product: Product, mode: SaleMode, conversions: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS) {
  return parseManualQuantity(mode === 'retail' ? '1' : saleQuantityPresets(product, mode)[0], product, conversions);
}
