import { describe, expect, it } from 'vitest';
import { generateInternalBarcode, scannedCode, stickersPerA4, validEan13, customerQrText } from './barcodeLabels';
describe('sticker sheet and scanning', () => {
  it('fits 3 × 9 = 27 stickers of 50×30 mm on one A4 page', () => { expect(stickersPerA4(50, 30)).toEqual({ cols: 3, rows: 9, perPage: 27 }); });
  it('fits 4 × 10 = 40 stickers of 40×25 mm on A4', () => { expect(stickersPerA4(40, 25)).toEqual({ cols: 4, rows: 10, perPage: 40 }); });
  it('uses a GS1 company prefix for worldwide codes', () => { const c = generateInternalBarcode(new Set(), () => .5, '896123456'); expect(c.startsWith('896123456')).toBe(true); expect(validEan13(c)).toBe(true); });
  it('rejects a store-only 2x prefix as GS1 prefix', () => { expect(() => generateInternalBarcode(new Set(), () => .5, '2012345')).toThrow(); });
  it('reads the EAN from a scanned customer QR', () => { const t = customerQrText({ brand: 'MJ', name: 'Daal', soldAs: '250 g', price: 'PKR 100.00', exp: '01/01/2027', barcode: '2000000000015' }); expect(t).toContain('EXP: 01/01/2027'); expect(scannedCode(t)).toBe('2000000000015'); });
});
