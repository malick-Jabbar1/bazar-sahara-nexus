import {describe,it,expect} from 'vitest';
import {allBarcodes,eanCheckDigit,validEan13,generateInternalBarcode,labelQuantity,resolveBarcode} from './barcodeLabels';
import {DEFAULT_UNIT_CONVERSIONS} from './unitConversions';
import type {Product} from '@/types';
const product = {id:'rice',name:'Rice',sku:'R1',unit:'kg',price:2600,stock:20,isActive:true} as Product;
describe('EAN-13 pack labels',() => {
 it('calculates the international EAN check digit',() => {expect(eanCheckDigit('400638133393')).toBe('1'); expect(validEan13('4006381333931')).toBe(true);expect(validEan13('4006381333932')).toBe(false);expect(validEan13('123')).toBe(false);});
 it('avoids used factory and pack identifiers',() => {const first=generateInternalBarcode(new Set(),()=>.123456789);expect(first).toHaveLength(13);expect(first.startsWith('20')).toBe(true);expect(validEan13(first)).toBe(true);let n=0;const second=generateInternalBarcode(new Set([first]),()=>n++ ? .2 : .123456789);expect(second).not.toBe(first);expect(allBarcodes([{...product,barcode:first,barcodePacks:[{barcode:second,quantity:.1,soldAs:'100 g'}]}])).toEqual(new Set([first,second]));});
 it('prices a 100g pack from the base-unit rate without changing stock',() => {expect(labelQuantity('100 g',product,DEFAULT_UNIT_CONVERSIONS)).toMatchObject({quantity:.1,total:260});expect(product.stock).toBe(20);});
 it('scans a pack as its weight, not one kilogram',() => {const p={...product,barcodePacks:[{barcode:'2000000000015',quantity:.25,soldAs:'250 g'}]};expect(resolveBarcode('2000000000015',[p])).toEqual({product:p,quantity:.25,soldAs:'250 g'});});
 it('rejects invalid, budget and fractional packed-product labels',() => {for(const q of ['0 g','-1 kg','Rs 100']) expect(()=>labelQuantity(q,product,DEFAULT_UNIT_CONVERSIONS)).toThrow();expect(()=>labelQuantity('100 g',{...product,unit:'packet'},DEFAULT_UNIT_CONVERSIONS)).toThrow();});
 it('refuses duplicate scan identifiers instead of selecting a wrong item',() => {expect(resolveBarcode('123',[{...product,barcode:'123'},{...product,id:'other',barcode:'123'}])).toBeUndefined();});
});
