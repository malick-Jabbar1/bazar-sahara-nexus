import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useReactToPrint } from 'react-to-print';
import { Barcode, Printer, Search, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ProductLanguageSelect } from '@/components/products/ProductLanguageSelect';
import { BarcodeLabel } from '@/components/barcode/BarcodeLabel';
import { allBarcodes, generateInternalBarcode, labelQuantity, stickersPerA4, validGs1Prefix } from '@/lib/barcodeLabels';
import { Switch } from '@/components/ui/switch';
import { format } from 'date-fns';
import { localizedName, matchesProductSearch, useProductLanguage } from '@/lib/productLanguage';
import { productStorage, settingsStorage } from '@/lib/storage';
import { getUnitConversions, isDivisibleUnit } from '@/lib/unitConversions';
import { useStoreBrand } from '@/hooks/useStore';
import { syncManager } from '@/lib/syncManager';
import { useToast } from '@/hooks/use-toast';

export default function GenerateBarcode() {
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { data: products = [], isLoading, error: loadError } = useQuery({networkMode: 'always', queryKey: ['barcode-products'], queryFn: () => productStorage.getAll()});
  const [language] = useProductLanguage();
  const brand = useStoreBrand();
  const settings = settingsStorage.get();
  const {toast} = useToast();
  const [size, setSize] = useState('50x30');
  const [copies, setCopies] = useState('10');
  const [packText, setPackText] = useState('250 g');
  const [error, setError] = useState('');
  const printRef = useRef<HTMLDivElement>(null);
  const [mfg, setMfg] = useState('');
  const [exp, setExp] = useState('');
  const [layout, setLayout] = useState<'roll' | 'a4'>('roll');
  const [showQr, setShowQr] = useState(true);
  const [gs1, setGs1] = useState(() => storeDeviceStorage.getItem('gs1CompanyPrefix') ?? '');
  const gs1Ok = !gs1 || validGs1Prefix(gs1);
  const dateText = (d: string) => d ? format(new Date(d + 'T00:00:00'), 'dd/MM/yyyy') : undefined;
  const dateError = mfg && exp && exp < mfg ? 'Expiry date must be after manufacturing date.' : '';
  const product = products.find(p => p.id === params.get('product'));
  const query = params.get('q') ?? '';
  const filter = params.get('filter') ?? 'loose';
  const choose = (key: string, value: string) => setParams(prev => {const next = new URLSearchParams(prev); next.set(key,value); return next;});
  const list = products.filter(p => p.isActive && (filter !== 'loose' || ['kg','gram'].includes(p.unit)) && matchesProductSearch(p,query));
  let pack: ReturnType<typeof labelQuantity> | undefined, packError = '';
  try { if (product) pack = labelQuantity(packText,product,getUnitConversions(settings)); } catch(e) { packError = (e as Error).message; }
  const existing = product?.barcodePacks?.find(b => Math.abs(b.quantity - (pack?.quantity ?? -1)) < .000001);
  const count = Number(copies);
  const validCopies = Number.isInteger(count) && count >= 1 && count <= 500;
  const [width,height] = size.split('x').map(Number);
  const sheet = stickersPerA4(width,height);
  const labelProps = product && pack ? {product,barcode:existing?.barcode ?? '',soldAs:existing?.soldAs ?? pack.soldAs,price:pack.total,brand:brand.name,currency:settings.currency,language,width,height,mfg:dateText(mfg),exp:dateText(exp),showQr} : undefined;
  const print = useReactToPrint({contentRef: printRef, documentTitle: 'Barcode-stickers', pageStyle: layout === 'a4' ? `@page {size: A4; margin: 5mm;} html, body {margin:0; padding:0; background:white;} .barcode-label {break-after:auto !important;} .a4-page {break-after:page;} .a4-page:last-child {break-after:auto;} * {-webkit-print-color-adjust:exact;print-color-adjust:exact;}` : `@page {size: ${width}mm ${height}mm; margin: 0;} html, body {margin:0; padding:0; background:white;} .barcode-label:last-child {break-after:auto !important;} * {-webkit-print-color-adjust:exact;print-color-adjust:exact;}`, onPrintError: () => setError('Could not open printing. Try a browser with printing support.')});
  const generate = () => {
    if (!product || !pack) return;
    try {
      const current = productStorage.getAll();
      const found = current.find(p => p.id === product.id);
      if (!found) throw new Error('Product no longer exists.');
      if (found.barcodePacks?.some(b => Math.abs(b.quantity-pack.quantity)<.000001)) {void queryClient.invalidateQueries({queryKey:['barcode-products']}); return;}
      if (!gs1Ok) throw new Error('GS1 company prefix must be 6–11 digits issued by GS1.');
      const barcode = generateInternalBarcode(allBarcodes(current), undefined, gs1);
      const updated = current.map(p => p.id === product.id ? {...p, barcodePacks:[...(p.barcodePacks ?? []),{barcode, quantity:pack.quantity,soldAs:pack.soldAs}],updatedAt:new Date().toISOString()} : p);
      if (!productStorage.save(updated)) throw new Error('Could not save the barcode on this device.');
      syncManager.syncProducts();
      void queryClient.invalidateQueries({queryKey:['barcode-products']}); setError('');
      toast({title:'Barcode generated',description:'Saved for this product and pack size. No stickers printed yet.'});
    } catch(e) {setError((e as Error).message);}
  };
  return <div className="space-y-6 animate-fade-in">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="flex items-center gap-2 text-2xl font-bold sm:text-3xl"><Barcode className="h-7 w-7 text-primary" />Generate Barcode</h1><p className="mt-1 text-sm text-muted-foreground">Pack loose goods. Create a label. Print only when you need it.</p></div><ProductLanguageSelect /></header>
    <div className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <Card><CardHeader><CardTitle className="flex items-center gap-2"><Package className="h-5 w-5" />Choose product</CardTitle></CardHeader><CardContent className="space-y-3">
        <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search barcode products" placeholder="Search name, Urdu or SKU…" value={query} onChange={e => choose('q',e.target.value)} /></div>
        <Select value={filter} onValueChange={v => choose('filter',v)}><SelectTrigger aria-label="Barcode product filter"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="loose">Loose products only</SelectItem><SelectItem value="all">All products</SelectItem></SelectContent></Select>
        <div className="max-h-[450px] space-y-2 overflow-y-auto" aria-label="Barcode products">
          {isLoading ? <p>Loading products…</p> : loadError ? <p role="alert">Could not read products on this device.</p> : !list.length ? <p className="py-8 text-center text-muted-foreground">No products found on this device. Add them in Products first.</p> : list.map(p => <button key={p.id} type="button" aria-pressed={product?.id === p.id} className={`flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-start transition-colors ${product?.id === p.id ? 'border-primary bg-primary/15' : 'border-border hover:bg-accent'}`} onClick={() => {choose('product',p.id);setPackText(['kg','gram'].includes(p.unit) ? '250 g' : `1 ${p.unit}`);setError('');}}>
            <span className="min-w-0"><span className="block font-medium" dir="auto">{localizedName(p,language)}</span><span className="text-xs text-muted-foreground">{p.sku}</span></span><span className="shrink-0 text-sm">{settings.currency} {p.price}/{p.unit}</span>
          </button>)}
        </div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Pack & sticker preview</CardTitle></CardHeader><CardContent className="space-y-5">
        {product ? <>
          <div className="space-y-2"><Label htmlFor="barcode-pack">Pack quantity / weight</Label><Input id="barcode-pack" value={packText} onChange={e => {setPackText(e.target.value);setError('');}} placeholder="250 g or 1 kg" />
            <div className="flex flex-wrap gap-2">{(['kg','gram'].includes(product.unit) ? ['100 g','250 g','500 g','1 kg'] : isDivisibleUnit(product.unit) ? [`0.5 ${product.unit}`,`1 ${product.unit}`] : [`1 ${product.unit}`,`2 ${product.unit}`]).map(v => <Button key={v} type="button" size="sm" variant="outline" onClick={() => setPackText(v)}>{v}</Button>)}</div>
            {packError && <p role="alert" className="text-sm text-destructive">{packError}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="barcode-copies">Number of stickers</Label><Input id="barcode-copies" inputMode="numeric" type="number" min="1" max="500" value={copies} onChange={e => setCopies(e.target.value)} />{!validCopies && <p className="text-xs text-destructive">Enter 1–500 whole stickers.</p>}</div><div><Label>Label size</Label><Select value={size} onValueChange={setSize}><SelectTrigger aria-label="Sticker size"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="50x30">50 × 30 mm</SelectItem><SelectItem value="40x25">40 × 25 mm</SelectItem></SelectContent></Select></div></div>
          <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="barcode-mfg">Mfg date (optional)</Label><Input id="barcode-mfg" type="date" value={mfg} onChange={e => setMfg(e.target.value)} /></div><div><Label htmlFor="barcode-exp">Exp date (optional)</Label><Input id="barcode-exp" type="date" value={exp} onChange={e => setExp(e.target.value)} /></div></div>
          {dateError && <p role="alert" className="text-sm text-destructive">{dateError}</p>}
          <div className="grid grid-cols-2 gap-3 items-end"><div><Label>Print on</Label><Select value={layout} onValueChange={v => setLayout(v as 'roll' | 'a4')}><SelectTrigger aria-label="Print layout"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="roll">Label roll (one per label)</SelectItem><SelectItem value="a4">A4 sheet (many per page)</SelectItem></SelectContent></Select></div>
            {layout === 'a4' && <Button type="button" variant="outline" onClick={() => setCopies(String(sheet.perPage))}>Fill one page ({sheet.perPage})</Button>}</div>
          {layout === 'a4' && <p className="text-xs text-muted-foreground">Maximum {sheet.perPage} stickers per A4 page ({sheet.cols} × {sheet.rows}). {validCopies && `${Math.ceil(count / sheet.perPage)} page(s) will print.`}</p>}
          <div className="flex items-center gap-2"><Switch id="barcode-qr" checked={showQr} onCheckedChange={setShowQr} /><Label htmlFor="barcode-qr">Customer QR (any phone camera shows name, price and dates)</Label></div>
          <div className="flex min-h-44 items-center justify-center rounded-xl border border-dashed border-primary/40 bg-muted/40 p-5">{labelProps && <BarcodeLabel {...labelProps} />}</div>
          {existing && <p className="text-center text-sm text-muted-foreground">EAN-13: <span className="font-mono">{existing.barcode}</span> · Saved for this pack size</p>}
          <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" onClick={generate} disabled={!pack || !!existing}><Barcode className="mr-2 h-4 w-4" />{existing ? 'Barcode saved' : 'Generate Code'}</Button><Button type="button" disabled={!existing || !validCopies || !pack || !!dateError} onClick={() => print()}><Printer className="mr-2 h-4 w-4" />Print Stickers</Button></div>
          <p className="text-xs text-muted-foreground">Set your printer to this label size, 100% scale and no headers. Printing opens your device’s print dialog; compatible printer software is required. Test one sticker before a batch.</p>
          {size === '40x25' && <p className="text-xs text-warning">Small labels reduce barcode size. Check scanning on your printer before batch printing.</p>}
        </> : <p className="py-16 text-center text-muted-foreground">Select a product to prepare its labels.</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </CardContent></Card>
    </div>
    <Card><CardContent className="space-y-2 pt-6"><Label htmlFor="gs1-prefix">GS1 company prefix (optional)</Label><Input id="gs1-prefix" inputMode="numeric" className="max-w-xs font-mono" placeholder="e.g. 896123456" value={gs1} onChange={e => {const v = e.target.value.replace(/\D/g,''); setGs1(v); storeDeviceStorage.setItem('gs1CompanyPrefix', v);}} />
      {!gs1Ok ? <p role="alert" className="text-sm text-destructive">Enter the 6–11 digit prefix from your GS1 membership certificate.</p> : <p className="text-xs text-muted-foreground">{gs1 ? 'New barcodes will be worldwide GTINs under your GS1 prefix. Codes made earlier stay store-only.' : 'Without a prefix, codes start with 20 and work in your store only. Get a prefix from GS1 Pakistan to make worldwide codes.'}</p>}
    </CardContent></Card>
    <p className="rounded-lg border p-3 text-sm text-muted-foreground">EAN-13 format with a calculated check digit. Generated numbers are for your store only—not GS1-registered worldwide retail codes. Each pack size gets its own barcode; scanning bills that weight at the current sale rate. Generating labels does not change stock.</p>
    <div style={{display:'none'}}><div ref={printRef}>{labelProps && existing && validCopies && (layout === 'a4'
      ? Array.from({length:Math.ceil(count / sheet.perPage)},(_,pg) => <div key={pg} className="a4-page" style={{display:'grid',gridTemplateColumns:`repeat(${sheet.cols}, ${width}mm)`,gap:'2mm'}}>{Array.from({length:Math.min(sheet.perPage,count - pg * sheet.perPage)},(_,i) => <BarcodeLabel key={i} {...labelProps} />)}</div>)
      : Array.from({length:count},(_,i) => <BarcodeLabel key={i} {...labelProps} />))}</div></div>
  </div>;
}
