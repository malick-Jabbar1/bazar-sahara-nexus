import type { Product } from '@/types';
import { parseManualQuantity } from './manualQuantityParser';
import { DEFAULT_UNIT_CONVERSIONS, PACK_UNITS, type UnitConversionSettings } from './unitConversions';
import { businessUnits, traditionalUnits, DEFAULT_BUSINESS_TYPE, type BusinessType } from './businessTypes';
export type SaleMode = 'retail' | 'wholesale';
/** Shortcuts only use units the store's Business Type sells in; every one is readable by the typed-Qty parser. */
export function saleQuantityPresets(product: Pick<Product, 'unit' | 'packSize'>, mode: SaleMode, business: BusinessType = DEFAULT_BUSINESS_TYPE): string[] {
  const unit = product.unit;
  const traditional = traditionalUnits(business);
  const dozen = businessUnits(business).includes('dozen');
  if (mode === 'retail') {
    if (unit === 'kg' || unit === 'gram') return traditional.includes('pao') ? ['100 g', '1 pao', '1 kg'] : ['250 g', '500 g', '1 kg'];
    if (unit === 'pound') return ['0.5 pound', '1 pound', '2 pound'];
    if (unit === 'liter') return ['0.5 liter', '1 liter', '2 liter'];
    if (unit === 'ml') return ['100 ml', '250 ml', '500 ml'];
    if (unit === 'meter') return ['1 meter', '2 meter', '5 meter'];
    if (unit === 'foot') return ['1 foot', '5 foot', '10 foot'];
    if (unit === 'yard') return ['1 yard', '2 yard', '5 yard'];
    if (unit === 'piece') return dozen ? ['1', '3 pcs', '1 dozen'] : ['1', '2 pcs', '5 pcs'];
    return ['1', '3', '6'];
  }
  const pack = product.packSize && Number.isFinite(product.packSize) && product.packSize > 0 && !PACK_UNITS.includes(unit) ? ['1 pack', '2 pack'] : [];
  if (unit === 'kg' || unit === 'gram') return [...pack, '10 kg', traditional.includes('maund') ? '1 man' : '25 kg'].slice(0, 3);
  if (unit === 'pound') return [...pack, '5 pound', '10 pound'].slice(0, 3);
  if (unit === 'liter') return [...pack, '10 liter', '20 liter'].slice(0, 3);
  if (unit === 'ml') return [...pack, '500 ml', '1000 ml'].slice(0, 3);
  if (unit === 'meter') return [...pack, '10 meter', '20 meter'].slice(0, 3);
  if (unit === 'foot') return [...pack, '10 foot', '50 foot'].slice(0, 3);
  if (unit === 'yard') return [...pack, '10 yard', '20 yard'].slice(0, 3);
  if (unit === 'piece') return [...pack, ...(dozen ? ['1 dozen', '2 dozen'] : ['10 pcs', '20 pcs'])].slice(0, 3);
  return [...pack, ...['1', '5', '10'].map(n => `${n} ${unit}`)].slice(0, 3);
}
/** Existing cart lines are never changed by a mode switch. New additions use the same parser as typed Qty. */
export function defaultSaleQuantity(product: Product, mode: SaleMode, conversions: UnitConversionSettings = DEFAULT_UNIT_CONVERSIONS, business: BusinessType = DEFAULT_BUSINESS_TYPE) {
  return parseManualQuantity(mode === 'retail' ? '1' : saleQuantityPresets(product, mode, business)[0], product, conversions);
}
