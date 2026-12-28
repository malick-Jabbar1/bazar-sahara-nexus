import { describe, expect, it } from 'vitest';
import type { Product } from '@/types';
import { defaultSaleQuantity, saleQuantityPresets } from './saleMode';
import { parseManualQuantity } from './manualQuantityParser';
const p = {id:'a',name:'Oil',price:100,stock:500,unit:'kg',packSize:16} as Product;
describe('retail and wholesale quantities', () => {
  it('keeps retail additions at one base unit', () => {expect(defaultSaleQuantity(p,'retail').value).toMatchObject({quantity:1,total:100});});
  it('adds a configured pack without changing the rate or catalog', () => {expect(defaultSaleQuantity(p,'wholesale').value).toMatchObject({quantity:16,total:1600,soldAs:'1 packet'});expect(p.price).toBe(100);});
  it('uses 10 kg for unconfigured weighted goods and 40 kg for man', () => {expect(defaultSaleQuantity({...p,packSize:undefined},'wholesale').value?.quantity).toBe(10);expect(parseManualQuantity('1 man',p).value?.quantity).toBe(40);});
  it('counts a dozen pieces and preserves existing dozen base units', () => {expect(defaultSaleQuantity({...p,unit:'piece',packSize:undefined},'wholesale').value?.quantity).toBe(12);expect(defaultSaleQuantity({...p,unit:'dozen',packSize:undefined},'wholesale').value?.quantity).toBe(1);});
  it('does not offer incompatible gram or dozen shortcuts for liquids and cartons', () => {expect(saleQuantityPresets({unit:'liter'},'retail')).toEqual(['0.5 liter','1 liter','2 liter']);expect(saleQuantityPresets({unit:'carton',packSize:24},'wholesale')).toEqual(['1 carton','5 carton','10 carton']);});
  it('all offered presets use the existing unit parser', () => {for (const unit of ['kg','gram','liter','meter','piece','dozen','box','carton','packet','service'] as const) for(const mode of ['retail','wholesale'] as const) for(const q of saleQuantityPresets({unit,packSize:16},mode)) expect(parseManualQuantity(q,{...p,unit}).ok,`${unit} ${q}`).toBe(true);});
});
