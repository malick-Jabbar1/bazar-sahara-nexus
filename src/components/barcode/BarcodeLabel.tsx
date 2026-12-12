import { useLayoutEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';
import { localizedName, type ProductLanguage } from '@/lib/productLanguage';
import type { Product } from '@/types';
import { validEan13 } from '@/lib/barcodeLabels';

export function BarcodeLabel({product, barcode, soldAs, price, brand, currency, language, width = 50, height = 30}: {
  product: Product; barcode: string; soldAs: string; price: number; brand: string; currency: string;
  language: ProductLanguage; width?: number; height?: number;
}) {
  const svg = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (svg.current && validEan13(barcode)) JsBarcode(svg.current, barcode, {
      format: 'EAN13', width: 1.4, height: 38, fontSize: 12, margin: 0, marginLeft: 16, marginRight: 12,
      background: '#ffffff', lineColor: '#000000', displayValue: true, textMargin: 0,
    });
  }, [barcode]);
  return <div data-testid="barcode-label" className="barcode-label" style={{width: `${width}mm`, height: `${height}mm`, boxSizing: 'border-box', padding: '1.5mm', color: '#000', background: '#fff', overflow: 'hidden', breakAfter: 'page', fontFamily: 'Arial, sans-serif', textAlign: 'center'}}>
    <div style={{fontSize:'9pt',fontWeight:700, whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{brand}</div>
    <div dir="auto" style={{fontSize:'9pt',lineHeight:1.25,whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{localizedName(product, language)}</div>
    <div style={{display:'flex',justifyContent:'space-between',gap:'1mm',fontSize:'8pt',lineHeight:1.5}}><span>{soldAs}</span><strong>{currency} {price.toFixed(2)}</strong></div>
    {validEan13(barcode) ? <svg ref={svg} role="img" aria-label={`EAN-13 ${barcode}`} style={{width:'100%',height:height === 30 ? '15mm' : '11mm',display:'block'}} /> : <div style={{fontSize:'8pt',padding:'2mm'}}>Generate a barcode to preview</div>}
  </div>;
}
