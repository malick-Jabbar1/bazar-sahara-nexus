import { saleQuantityPresets, type SaleMode } from "@/lib/saleMode";
import { useBusinessType } from "@/hooks/useStore";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import type { AppSettings, OrderItem, Product } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { localizedName, isRtl, type ProductLanguage } from "@/lib/productLanguage";
import { parseManualQuantity } from "@/lib/manualQuantityParser";
import { formatQuantity, getUnitConversions, isDivisibleUnit } from "@/lib/unitConversions";

function InvoiceRow({ item, product, saleMode = "retail", index, settings, language, onChange, onRateChange, onRemove, onValidity }: {
  item: OrderItem; product?: Product; saleMode?: SaleMode; index: number; settings: AppSettings; language: ProductLanguage;
  onChange: (id: string, changes: Pick<OrderItem, "quantity" | "total" | "soldAs">) => boolean;
  onRateChange: (id: string, price: number) => boolean;
  onRemove: (id: string) => boolean;
  onValidity: (id: string, valid: boolean) => void;
}) {
  const business = useBusinessType();
  const stackNote = /^(Front grid:|Truck block:|Layers:)/.test(item.soldAs ?? "");
  const displayQuantity = () => (item.soldAs && !stackNote && !/^Rs /i.test(item.soldAs) ? item.soldAs : undefined) ?? `${formatQuantity(item.quantity)} ${item.unit ?? "piece"}`;
  const [qty, setQty] = useState(displayQuantity);
  const [amount, setAmount] = useState(item.total.toFixed(2));
  const [error, setError] = useState("");
  const [rate, setRate] = useState(item.price.toFixed(2));
  useEffect(() => { setRate(item.price.toFixed(2)); }, [item.price]);
  // Voice edits also refresh the displayed values. User drafts are retained until valid.
  useEffect(() => { setQty(displayQuantity()); setAmount(item.total.toFixed(2)); setError(""); }, [item.quantity, item.total, item.soldAs]);
  useEffect(() => { onValidity(item.productId, !error); }, [error, item.productId]);
  const apply = (raw: string, isAmount: boolean) => {
    if (!product) { setError("This product is no longer available."); return; }
    let source = raw;
    if (isAmount) {
      const n = Number(raw);
      if (!raw.trim() || !Number.isFinite(n) || n <= 0) { setError("Enter an amount greater than zero."); return; }
      if (isDivisibleUnit(product.unit)) source = `Rs ${raw}`;
      else {
        const q = n / item.price;
        const pieces = product.unit === "dozen" ? q * 12 : q;
        if (Math.abs(pieces - Math.round(pieces)) > 0.000001) { setError("That amount does not buy a whole item. Change the quantity instead."); return; }
        source = String(q);
      }
    }
    const parsed = parseManualQuantity(source, { ...product, price: item.price }, getUnitConversions(settings));
    if (!parsed.ok || !parsed.value) { setError(parsed.error ?? "Invalid quantity."); return; }
    const v = parsed.value;
    if (v.quantity > product.stock) { setError(`Only ${formatQuantity(product.stock)} ${product.unit} available.`); return; }
    const accepted = onChange(item.productId, { quantity: v.quantity, total: v.total, soldAs: v.soldAs });
    if (!accepted) { setError("Could not update this item."); return; }
    setError("");
    if (isAmount) setQty(`${formatQuantity(v.quantity)} ${product.unit}`);
    else setAmount(v.total.toFixed(2));
  };
  return <>
    <tr className="pbe-invoice-row border-b border-border">
      <td data-label="Item" className="p-2 text-muted-foreground">{index + 1}</td>
      <td data-label="Product" className="pbe-invoice-name p-2 font-medium" dir={isRtl(language) ? "rtl" : undefined}>{localizedName(item, language)}{stackNote && <p className="text-sm text-gold break-words mt-1" dir="ltr">{item.soldAs}</p>}</td>
      <td data-label="Qty/Unit" className="p-2"><Input aria-label={`Qty/Unit ${item.productName}`} value={qty} onChange={e => { setQty(e.target.value); apply(e.target.value, false); }} className="min-w-32" />
        <div className="flex gap-1 pt-1">{saleQuantityPresets(product ?? { unit: item.unit ?? "piece" }, saleMode, business).map(q => <Button key={q} type="button" size="sm" variant="ghost" className="h-11 px-3 text-sm md:h-6 md:px-1 md:text-[10px]" onClick={() => { setQty(q); apply(q, false); }}>{q}</Button>)}</div>
      </td>
      <td data-label={`Rate (${settings.currency})`} className="p-2 text-right tabular-nums"><Input aria-label={`Rate ${item.productName}`} inputMode="decimal" value={rate} onChange={e => {
        setRate(e.target.value);
        const price = Number(e.target.value);
        if (!e.target.value.trim() || !Number.isFinite(price) || price <= 0) { setError("Enter a rate greater than zero."); return; }
        if (!onRateChange(item.productId, price)) { setError("Could not update this rate."); return; }
        setAmount((item.quantity * price).toFixed(2)); setError("");
      }} className="min-w-24 text-right" /><div className="text-xs text-muted-foreground">/{item.unit}</div></td>
      <td data-label={`Amount (${settings.currency})`} className="p-2"><Input aria-label={`Amount ${item.productName}`} inputMode="decimal" value={amount} onChange={e => { setAmount(e.target.value); apply(e.target.value, true); }} className="min-w-28 text-right tabular-nums" /></td>
      <td data-label="Action" className="pbe-invoice-action p-2"><Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item.productName}`} onClick={() => onRemove(item.productId)}><Trash2 className="h-4 w-4 text-destructive" /></Button></td>
    </tr>
    {error && <tr className="pbe-invoice-error"><td colSpan={6} className="px-2 py-1 text-xs text-destructive" role="alert">{error}</td></tr>}
  </>;
}

export function PosInvoiceTable(props: {
  saleMode?: SaleMode; items: OrderItem[]; products: Product[]; settings: AppSettings; language: ProductLanguage;
  onChange: (id: string, changes: Pick<OrderItem, "quantity" | "total" | "soldAs">) => boolean;
  onRateChange: (id: string, price: number) => boolean;
  onRemove: (id: string) => boolean;
  onValidity: (id: string, valid: boolean) => void;
}) {
  return <div className="min-w-0 overflow-x-auto" aria-label="Selected items invoice">
    <table className="pbe-invoice-table w-full md:min-w-[660px] text-sm">
      <thead className="bg-primary/10 text-primary"><tr>{["Item", "Product", "Qty/Unit", `Rate (${props.settings.currency})`, `Amount (${props.settings.currency})`, "Action"].map(h => <th key={h} className="p-2 text-left font-semibold">{h}</th>)}</tr></thead>
      <tbody>{props.items.map((item, index) => <InvoiceRow key={item.productId} {...props} item={item} index={index} product={props.products.find(p => p.id === item.productId)} />)}</tbody>
      <tfoot className="border-t-2 border-primary/40 bg-muted/40"><tr><td colSpan={4} className="p-3 font-bold">ITEMS TOTAL</td><td colSpan={2} className="p-3 text-right font-bold tabular-nums">{props.settings.currency} {props.items.reduce((s, i) => s + i.total, 0).toFixed(2)}</td></tr></tfoot>
    </table>
  </div>;
}
