import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { Camera, ScanLine, ShieldCheck, ArrowRight, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { productStorage, settingsStorage } from "@/lib/storage";
import { localizedName, matchesProductSearch, useProductLanguage } from "@/lib/productLanguage";
import { detectPacks, packLine, tapMark, type PackMark } from "@/lib/packCounter";
import { formatQuantity, roundMoney } from "@/lib/unitConversions";
import { useAuth } from "@/hooks/useAuth";
import { canAccessRoute } from "@/lib/roleAccess";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { stackCount, stackInteger } from "@/lib/stackCounter";

export default function CameraPackCounter() {
  const [params, setParams] = useSearchParams();
  const { data: products = [], isLoading, error, refetch } = useQuery({ networkMode: "always", queryKey: ["pack-counter-products"], queryFn: () => productStorage.getAll() });
  const refreshProducts = useCallback(() => { void refetch(); }, [refetch]);
  useRealtimeSync("products", refreshProducts);
  const [language] = useProductLanguage();
  const { role } = useAuth();
  const photoRef = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string>();
  const [marks, setMarks] = useState<PackMark[]>([]);
  const [count, setCount] = useState("");
  const [price, setPrice] = useState("");
  const [pack, setPack] = useState("1");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [columns, setColumns] = useState("");
  const [rows, setRows] = useState("");
  const [depth, setDepth] = useState("");
  const [extras, setExtras] = useState("0");
  const [layers, setLayers] = useState<string[]>([""]);
  const mode = ["grid", "truck", "layers"].includes(params.get("mode") ?? "") ? params.get("mode")! : "visual";
  const measurements = mode === "layers" ? { mode, layers: layers.map(stackInteger) }
    : { mode, columns: stackInteger(columns), rows: stackInteger(rows), ...(mode === "truck" ? { depth: stackInteger(depth), extras: stackInteger(extras) } : {}) };
  const calculated = mode !== "visual" ? stackCount(measurements) : undefined;
  const actualCount = mode === "visual" ? stackInteger(count) : calculated?.ok ? calculated.count : NaN;
  const editMeasurement = (update: () => void) => { update(); setConfirmed(false); };
  const query = params.get("q") ?? "";
  const product = products.find(p => p.id === params.get("product"));
  const currency = settingsStorage.get().currency;
  const packQuantity = Number(pack);
  const knownPacks = product?.barcodePacks ?? [];
  const change = (key: string, value: string) => setParams(prev => { const n = new URLSearchParams(prev); n.set(key, value); return n; });
  useEffect(() => {
    setPack("1"); setPrice(product ? String(product.price) : ""); setConfirmed(false);
  }, [product?.id]);
  const packDefinitions = JSON.stringify(knownPacks);
  useEffect(() => { setConfirmed(false); }, [product?.stock, product?.unit, product?.isActive, packDefinitions, product?.price, mode]);
  const changePack = (value: string) => { setPack(value); setPrice(product ? String(roundMoney(Number(value) * product.price)) : ""); setConfirmed(false); };
  const validPack = packQuantity === 1 || knownPacks.some(p => p.quantity === packQuantity);
  const result = product?.isActive && validPack ? packLine({ count: actualCount, pricePerPack: Number(price), packQuantity, stock: product.stock, unit: product.unit }) : undefined;
  const revise = (next: PackMark[]) => { setMarks(next); setCount(String(next.length)); setConfirmed(false); };
  const analyse = () => {
    const canvas = photoRef.current;
    if (!canvas || !photo) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) { setPhotoError("This device cannot read the photo. Enter the pack count instead."); return; }
    const found = detectPacks(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
    revise(found.marks); setNote(found.note ?? "Suggested count only. Check every visible pack and correct the marks before adding to your bill.");
  };
  const loadPhoto = async (file?: File) => {
    if (!file) return;
    setConfirmed(false); setPhotoError(""); setBusy(true); setPhoto(undefined); revise([]);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error("Choose a photo smaller than 20 MB.");
      const url = URL.createObjectURL(file);
      try {
        const image = new Image(); image.src = url; await image.decode();
        const canvas = photoRef.current;
        if (!canvas) return;
        const scale = Math.min(1, 480 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("This device cannot read photos. Enter the count instead.");
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        setPhoto(canvas.toDataURL("image/jpeg", 0.9));
        if (mode === "visual") {
          const found = detectPacks(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          revise(found.marks); setNote(found.note ?? "Suggested count only. Check every visible pack and correct the marks before adding to your bill.");
        }
      } finally { URL.revokeObjectURL(url); }
    } catch (e) { setPhotoError(e instanceof Error ? e.message : "Photo unavailable. Try a JPEG or PNG photo, or enter the count."); }
    finally { setBusy(false); }
  };
  const ready = confirmed && result?.ok && !busy;
  const billParams = new URLSearchParams({ new: "1", packProduct: product?.id ?? "", packCount: String(actualCount), packQuantity: String(packQuantity), packPrice: price });
  if (calculated?.ok) billParams.set("packStack", JSON.stringify(measurements));
  const billUrl = product && result?.ok ? `/sales?${billParams}` : "/sales";
  return <div className="space-y-5 min-w-0">
    <header><h1 className="text-3xl font-bold flex items-center gap-2"><Camera className="shrink-0" />Camera Pack Counter</h1><p className="text-muted-foreground mt-2">Verify bags, stacks and truck loads, then calculate your bill.</p></header>
    <div className="rounded-xl border border-gold/40 bg-primary/5 p-4 flex gap-3"><ShieldCheck className="shrink-0 text-primary" /><p>Your photo is processed on this device, not uploaded or saved with the bill. Camera counts are suggestions, not guaranteed totals. Hidden bags cannot be counted from a single photo. Stack arithmetic is exact only when you verify every measurement and check for gaps.</p></div>
    <div className="grid lg:grid-cols-2 gap-5 min-w-0">
      <Card><CardHeader><CardTitle>1. Choose product & pack</CardTitle></CardHeader><CardContent className="space-y-4">
        {isLoading && <p role="status">Loading products…</p>}{error && <p role="alert">Products could not be loaded.</p>}
        <Label htmlFor="pack-search">Search products</Label><Input id="pack-search" placeholder="Name, Urdu or SKU" value={query} onChange={e => change("q", e.target.value)} />
        <Label htmlFor="counter-product">Product</Label><select id="counter-product" className="pbe-field w-full rounded-md p-2" value={product?.id ?? ""} onChange={e => change("product", e.target.value)}><option value="">Choose a product</option>{products.filter(p => p.isActive && matchesProductSearch(p, query)).map(p => <option key={p.id} value={p.id}>{localizedName(p, language)} · {p.sku}</option>)}</select>
        {product && <><Label htmlFor="counter-pack">Size of one pack</Label><select id="counter-pack" className="pbe-field w-full rounded-md p-2" value={pack} onChange={e => changePack(e.target.value)}><option value="1">1 {product.unit}</option>{knownPacks.filter(p => p.quantity !== 1).map(p => <option key={p.barcode} value={p.quantity}>{p.soldAs} ({formatQuantity(p.quantity)} {product.unit})</option>)}</select><p className="text-muted-foreground">In stock: {product.stock} {product.unit}. Add other preweighed pack sizes in Generate Barcode.</p></>}
        <Label htmlFor="counter-price">Price per pack ({currency})</Label><Input id="counter-price" inputMode="decimal" value={price} onChange={e => { setPrice(e.target.value); setConfirmed(false); }} />
        <p className="text-muted-foreground">Starts with the current catalog rate × pack size. Changing this price affects this sale only.</p>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>2. Count & check</CardTitle></CardHeader><CardContent className="space-y-4">
        <Label htmlFor="counter-mode">Counting method</Label>
        <select id="counter-mode" className="pbe-field w-full rounded-md p-2" value={mode} onChange={e => { setConfirmed(false); change("mode", e.target.value); }}>
          <option value="visual">Photo / manual count</option><option value="grid">Front grid (one bag deep)</option><option value="truck">Truck / pallet block</option><option value="layers">Layer-by-layer stack</option>
        </select>
        {mode === "visual" ? <p>Lay packs apart in one layer on a plain, contrasting surface. Include a clear border. Touching stacks need manual correction or a stack method.</p> : <p>A photo is optional for visual checking. Enter measurements you verified physically; this method does not detect or guess hidden bags.</p>}
        {(mode === "grid" || mode === "truck") && <>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label htmlFor="stack-columns">Columns across</Label><Input id="stack-columns" inputMode="numeric" value={columns} onChange={e => editMeasurement(() => setColumns(e.target.value))} /></div>
            <div className="space-y-2"><Label htmlFor="stack-rows">Layers high</Label><Input id="stack-rows" inputMode="numeric" value={rows} onChange={e => editMeasurement(() => setRows(e.target.value))} /></div>
            {mode === "truck" && <><div className="space-y-2"><Label htmlFor="stack-depth">Depth rows</Label><Input id="stack-depth" inputMode="numeric" value={depth} onChange={e => editMeasurement(() => setDepth(e.target.value))} /></div><div className="space-y-2"><Label htmlFor="stack-extras">Extra loose bags</Label><Input id="stack-extras" inputMode="numeric" value={extras} onChange={e => editMeasurement(() => setExtras(e.target.value))} /></div></>}
          </div>
          <p className="text-gold">{mode === "truck" ? "Use only for a complete rectangular block with no missing bags. Extras must be outside that block, not counted twice. For incomplete loads, use layer-by-layer totals." : "Use only for a complete front grid exactly one bag deep. For varying rows, use layer-by-layer totals."}</p>
          {calculated?.ok && stackInteger(columns) <= 10 && stackInteger(rows) <= 10 && <div aria-label="Front face diagram" className="space-y-2"><p className="text-sm text-muted-foreground">Measurement diagram — not camera detection. Front face only.</p><div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${stackInteger(columns)}, minmax(0, 1fr))` }}>{Array.from({length: stackInteger(columns) * stackInteger(rows)}, (_, i) => <span key={i} className="rounded border border-gold/40 bg-primary/10 text-gold text-center py-1">{i + 1}</span>)}</div>{mode === "truck" && <p>{depth} complete depth rows + {extras} loose bags</p>}</div>}
        </>}
        {mode === "layers" && <><p>Enter the total bags in each horizontal layer, including its full depth. If depth is unknown, do not bill from this estimate.</p><div className="space-y-3">{layers.map((value, i) => <div key={i} className="flex items-end gap-2"><div className="flex-1 min-w-0 space-y-2"><Label htmlFor={`stack-layer-${i}`}>Layer {i + 1} bags</Label><Input id={`stack-layer-${i}`} inputMode="numeric" value={value} onChange={e => editMeasurement(() => setLayers(prev => prev.map((n, j) => j === i ? e.target.value : n)))} /></div><Button variant="outline" disabled={layers.length === 1} aria-label={`Remove layer ${i + 1}`} onClick={() => editMeasurement(() => setLayers(prev => prev.filter((_, j) => j !== i)))}>Remove</Button></div>)}</div><Button variant="outline" disabled={layers.length >= 100} onClick={() => editMeasurement(() => setLayers(prev => [...prev, ""]))}>Add layer</Button></>}
        {calculated && <p role={calculated.ok ? "status" : "alert"} className={calculated.ok ? "text-gold font-bold break-words" : "text-destructive"}>{calculated.ok ? calculated.breakdown : "error" in calculated ? calculated.error : "Check measurements."}</p>}
        <input ref={fileRef} className="hidden" aria-label="Pack photo" type="file" accept="image/*" capture="environment" onChange={e => { void loadPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        <Button type="button" disabled={busy} className="w-full" onClick={() => fileRef.current?.click()}><Camera className="mr-2 h-5 w-5" />{busy ? "Reading photo…" : "Take or choose pack photo"}</Button>
        <canvas ref={photoRef} className="hidden" />
        {photo && <><div className="relative w-full overflow-hidden rounded-lg border border-primary/40" role="button" tabIndex={0} aria-label="Pack photo: tap packs to correct count" onClick={e => {if (mode !== "visual") return; const r = e.currentTarget.getBoundingClientRect(); revise(tapMark(marks, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height));}}><img src={photo} alt="Your pack photo with suggested count marks" className="w-full block" />{mode === "visual" && marks.map((m, i) => <span key={i} className={`pointer-events-none absolute grid h-8 w-8 place-items-center rounded-full border-2 font-bold text-white ${m.touching ? "border-yellow-300 bg-amber-700" : "border-white bg-emerald-700"}`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, transform: "translate(-50%, -50%)" }}>{i + 1}</span>)}</div><p>{mode === "visual" ? "Tap an unmarked pack to add it. Tap a numbered mark to remove it. You can also type the real count below." : "Reference photo only: the total comes from your verified measurements, not photo marks."}</p>{mode === "visual" && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={analyse}><ScanLine className="mr-2 h-4 w-4" />Count again</Button><Button variant="outline" onClick={() => revise([])}><RotateCcw className="mr-2 h-4 w-4" />Clear marks</Button></div>}</>}
        {mode === "visual" && note && <p role="status" className="text-gold">{note}</p>}{photoError && <p role="alert" className="text-destructive">{photoError}</p>}
        {mode === "visual" && <><Label htmlFor="counter-count">Actual number of packs</Label><Input id="counter-count" inputMode="numeric" value={count} onChange={e => { setCount(e.target.value); setConfirmed(false); }} /><p className="text-muted-foreground">Typed count overrides photo marks. It must be checked against the actual bags.</p></>}
      </CardContent></Card>
    </div>
    <Card className="border-gold/40"><CardHeader><CardTitle>3. Confirm & add to bill</CardTitle></CardHeader><CardContent className="space-y-4"><p className="text-xl font-bold text-gold">{result?.ok ? `${actualCount} packs × ${currency} ${Number(price).toFixed(2)} = ${currency} ${result.amount.toFixed(2)}` : "Choose a product and enter the pack count and price."}</p>{product && !result?.ok && <p role="alert" className="text-destructive">{result?.error ?? "Select an active product and a valid pack size."}</p>}<label className="flex items-center gap-3 cursor-pointer"><Checkbox aria-label="I checked the pack count and price" checked={confirmed} onCheckedChange={v => setConfirmed(v === true)} disabled={!result?.ok || busy} /><span>{mode === "visual" ? "I checked the actual pack count, pack size and price." : "I physically checked every layer and depth, no gaps or double-counted extras, pack size and price."}</span></label>{canAccessRoute(role, "/sales") ? <Button asChild={!!ready} disabled={!ready}>{ready ? <Link to={billUrl}>Add confirmed packs to bill <ArrowRight className="ml-2 h-4 w-4" /></Link> : <span>Add confirmed packs to bill</span>}</Button> : <p>Counting only: your role cannot open sales.</p>}<p className="text-muted-foreground">This opens a new sale for review. Stack measurements are carried onto the invoice line; photos are not saved. Nothing is charged or deducted from stock until checkout.</p></CardContent></Card>
  </div>;
}
