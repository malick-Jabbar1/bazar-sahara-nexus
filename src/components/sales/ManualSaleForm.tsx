import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Check, ChevronsUpDown, ListChecks, Plus, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { buildManualSale, type ManualSaleInput, type ManualSaleLine } from '@/lib/manualSales';
import { generateId, orderStorage, settingsStorage } from '@/lib/storage';
import { realtimeSyncManager } from '@/lib/realtimeSync';
import { logAuditEvent } from '@/lib/auditLog';
import { useToast } from '@/hooks/use-toast';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Checkbox } from '@/components/ui/checkbox';
import { productStorage } from '@/lib/storage';
import { parseManualQuantity } from '@/lib/manualQuantityParser';
import { formatQuantity, isDivisibleUnit } from '@/lib/unitConversions';
import { localizedName, matchesProductSearch, speechLanguage, useProductLanguage } from '@/lib/productLanguage';
import { VoiceSearchButton } from '@/components/sales/VoiceSearchButton';
import { matchBillingProducts, splitVoiceSegments } from '@/lib/voiceBilling';
import { ProductLanguageSelect } from '@/components/products/ProductLanguageSelect';
import type { Product } from '@/types';
import { useBusinessType } from '@/hooks/useStore';
import { businessUnits, traditionalUnits, UNIT_LABELS } from '@/lib/businessTypes';
import { saleQuantityPresets } from '@/lib/saleMode';
import { customerStorage } from '@/lib/storage';
import { PaymentMethodSelect } from './PaymentMethodSelect';
import { broadMethod } from '@/lib/receivables';

type FormLine = ManualSaleLine & { qtyText: string; budgetText?: string; amountText?: string; qtyError?: string; qtyHint?: string; packSize?: number };
const DIVISIBLE_CHIPS = ['50 g', '100 g', '1 pao', 'adha kilo', '1 kg'];
const COUNT_CHIPS = ['1', '6 pcs', '1 dozen', '2 dozen'];

/** Re-runs the smart quantity parser for a line whenever its text, unit or price changes. */
function recalc(line: FormLine): FormLine {
  const source = line.budgetText ?? line.qtyText;
  if (!source.trim()) return { ...line, quantity: 0, lockedTotal: undefined, soldAs: undefined, qtyError: undefined, qtyHint: undefined };
  const result = parseManualQuantity(source, { unit: line.unit, price: line.price, packSize: line.packSize }, settingsStorage.get().unitConversions);
  if (!result.ok) return { ...line, quantity: 0, lockedTotal: undefined, soldAs: undefined, qtyError: result.error, qtyHint: undefined };
  const v = result.value;
  const qtyText = line.budgetText ? `${formatQuantity(v.quantity)} ${line.unit}` : line.qtyText;
  return { ...line, qtyText, quantity: v.quantity, lockedTotal: v.mode === 'budget' ? v.total : undefined, soldAs: v.soldAs, qtyError: undefined, qtyHint: v.explanation };
}
const fromProduct = (product: Product, base: FormLine): FormLine => recalc({
  ...base, productId: product.id, name: product.name, unit: product.unit === 'service' ? 'piece' : product.unit,
  price: product.price, purchasePrice: product.cost, nameTranslations: product.translations, packSize: product.packSize,
});

const newLine = (): FormLine => ({ id: generateId(), name: '', quantity: 1, unit: 'piece', price: 0, qtyText: '1' });
type FormInput = Omit<ManualSaleInput, 'lines'> & { lines: FormLine[] };
const initialInput = (): FormInput => ({
  lines: [newLine()], date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  customerName: '', paymentMethod: 'cash', discount: 0,
  taxRate: settingsStorage.get().taxRate, notes: '',
});

export function ManualSaleForm({ open, onOpenChange, onSaleCreated }: {
  open: boolean; onOpenChange: (open: boolean) => void; onSaleCreated: () => void;
}) {
  const business = useBusinessType();
  // Only this business's units; Karyana and Wholesale keep their traditional-weight shortcuts.
  const units: ManualSaleLine['unit'][] = businessUnits(business).filter(unit => unit !== 'service');
  const chipsFor = (unit: ManualSaleLine['unit']) => traditionalUnits(business).includes('pao')
    ? (isDivisibleUnit(unit) ? DIVISIBLE_CHIPS : COUNT_CHIPS)
    : saleQuantityPresets({ unit }, 'retail', business);
  const [input, setInput] = useState<FormInput>(initialInput);
  const [products, setProducts] = useState<Product[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [openCombo, setOpenCombo] = useState<string | null>(null);
  const [pickSearch, setPickSearch] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [language] = useProductLanguage();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const settings = settingsStorage.get();
  const money = (amount: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: settings.currency }).format(amount);

  useEffect(() => {
    if (open) { setInput(initialInput()); setError(''); setSaving(false); setProducts(productStorage.getAll().filter(p => p.isActive !== false && p.unit !== 'service')); }
  }, [open]);

  const patchLine = (id: string, patch: Partial<FormLine>) => setInput(prev => ({
    ...prev, lines: prev.lines.map(line => line.id === id ? recalc({ ...line, ...patch }) : line),
  }));
  /** Typing a rupee amount recalculates the quantity: budget lock for weighed items, piece count otherwise. */
  const setAmount = (line: FormLine, text: string) => {
    const amount = Number(text);
    if (!text.trim() || !Number.isFinite(amount) || amount <= 0) return patchLine(line.id, { amountText: text, budgetText: undefined });
    if (isDivisibleUnit(line.unit)) return patchLine(line.id, { amountText: text, budgetText: `Rs ${amount}` });
    const qty = line.price > 0 ? Math.round((amount / line.price) * 1000) / 1000 : 0;
    patchLine(line.id, { amountText: text, budgetText: undefined, qtyText: String(qty) });
  };
  const chooseProduct = (id: string, product: Product) => setInput(prev => ({
    ...prev, lines: prev.lines.map(line => line.id === id ? fromProduct(product, line) : line),
  }));
  const addPicked = () => {
    const chosen = products.filter(p => picked.includes(p.id));
    setInput(prev => {
      const kept = prev.lines.filter(l => l.name.trim() || l.productId);
      return { ...prev, lines: [...kept, ...chosen.map(p => fromProduct(p, newLine()))].length ? [...kept, ...chosen.map(p => fromProduct(p, newLine()))] : [newLine()] };
    });
    setPicked([]); setPickSearch(''); setPickerOpen(false);
  };
  const searchMatches = matchBillingProducts(pickSearch, products);
  const pickList = pickSearch.trim() && searchMatches.candidates.length ? searchMatches.candidates : products.filter(p => matchesProductSearch(p, pickSearch));
  const [voiceChoices, setVoiceChoices] = useState<Array<{ segment: string; candidates: Product[] }>>([]);
  const [voiceNote, setVoiceNote] = useState('');
  /** Spoken phrases ("cheeni aur anday") tick every item that has exactly one match. */
  const handleVoice = (text: string) => {
    const segments = splitVoiceSegments(text).map(s => s.trim()).filter(Boolean);
    const ticked: string[] = []; const unclear: string[] = [];
    const choices: Array<{segment: string; candidates: Product[]}> = [];
    for (const seg of segments) {
      const match = matchBillingProducts(seg, products);
      if (match.matched) ticked.push(match.matched.id);
      else { unclear.push(seg); if (match.candidates.length) choices.push({segment: seg, candidates: match.candidates}); }
    }
    setVoiceChoices(choices);
    if (ticked.length) setPicked(prev => [...new Set([...prev, ...ticked])]);
    setPickSearch(unclear.length ? unclear[unclear.length - 1] : '');
    setVoiceNote(`Heard “${text}”.${ticked.length ? ` Ticked ${ticked.length} item${ticked.length > 1 ? 's' : ''}.` : ''}${unclear.length ? ' Pick the right one from the list.' : ''}`);
  };
  const lineTotal = (line: FormLine) => line.lockedTotal ?? (Number.isFinite(line.quantity * line.price) ? Math.round(line.quantity * line.price * 100) / 100 : 0);
  let preview: ReturnType<typeof buildManualSale> | undefined;
  let previewError = '';
  try { preview = buildManualSale(input, 'preview'); } catch (err) { previewError = err instanceof Error ? err.message : ''; }

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const bad = input.lines.find(l => l.qtyError);
      if (bad) throw new Error(`${bad.name || 'Item'}: ${bad.qtyError}`);
      const order = buildManualSale(input, generateId());
      if (!orderStorage.save([...orderStorage.getAll(), order])) {
        throw new Error('Could not save this sale on this device. Free some storage and try again.');
      }
      void logAuditEvent('sale_created', {
        order_id: order.id, order_number: order.orderNumber, total: order.total,
        items_count: order.items.length, payment_method: order.paymentMethod,
        customer_name: order.customerName || 'Walk-in', source: 'manual', sale_date: order.createdAt,
      });
      realtimeSyncManager.syncOrders();
      onSaleCreated();
      onOpenChange(false);
      toast({ title: 'Manual sale saved', description: `${order.orderNumber} · ${money(order.total)}` });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save sale.');
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[100dvh] w-full max-w-4xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[90dvh]">
        <DialogHeader className="shrink-0 border-b p-5 text-left">
          <DialogTitle>Manual Sale</DialogTitle>
          <DialogDescription>Record a paper or uncataloged sale. Stock and loyalty balances are not changed.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="manual-date">Sale date / time</Label>
                <Input id="manual-date" type="datetime-local" required value={input.date}
                  max={format(new Date(), "yyyy-MM-dd'T'HH:mm")} onChange={e => setInput({ ...input, date: e.target.value })} className="min-w-0" />
              </div>
              <div className="space-y-2"><Label htmlFor="manual-customer">Customer name (optional)</Label>
                <Input id="manual-customer" placeholder="Walk-in" value={input.customerName} onChange={e => setInput({ ...input, customerName: e.target.value })} />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button type="button" variant="secondary" className="gap-2" onClick={() => setPickerOpen(true)} disabled={!products.length}><ListChecks className="h-4 w-4" />Select from catalog</Button>
              <ProductLanguageSelect />
            </div>
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full min-w-[680px] text-sm">
                <thead className="bg-primary text-primary-foreground">
                  <tr>
                    <th className="w-10 p-2 text-center">Item</th><th className="p-2 text-left">Product</th>
                    <th className="w-36 p-2 text-center">Qty/Unit</th><th className="w-28 p-2 text-center">Rate (Rs.)</th>
                    <th className="w-32 p-2 text-center">Amount (Rs.)</th><th className="w-10 p-2"><span className="sr-only">Remove</span></th>
                  </tr>
                </thead>
                <tbody>
                  {input.lines.map((line, index) => (
                    <tr key={line.id} className="border-t align-top">
                      <td className="p-2 pt-4 text-center tabular-nums">{index + 1}</td>
                      <td className="p-2">
                        <div className="flex gap-1.5">
                          <Popover open={openCombo === line.id} onOpenChange={o => setOpenCombo(o ? line.id : null)}>
                            <PopoverTrigger asChild>
                              <Button type="button" variant="outline" size="icon" className="shrink-0" aria-label={`Search catalog for item ${index + 1}`}><ChevronsUpDown className="h-4 w-4" /></Button>
                            </PopoverTrigger>
                            <PopoverContent className="w-[min(22rem,90vw)] p-0" align="start">
                              <Command filter={(value, search) => { const p = products.find(x => x.id === value); return p && (!search.trim() || matchBillingProducts(search, products).candidates.some(c => c.id === p.id) || matchesProductSearch(p, search)) ? 1 : 0; }}>
                                <CommandInput placeholder="Search name, Urdu, SKU…" />
                                <CommandList><CommandEmpty>No product found. Type a custom name instead.</CommandEmpty>
                                  <CommandGroup>{products.map(p => (
                                    <CommandItem key={p.id} value={p.id} onSelect={() => { chooseProduct(line.id, p); setOpenCombo(null); }}>
                                      <Check className={`mr-2 h-4 w-4 ${line.productId === p.id ? 'opacity-100' : 'opacity-0'}`} />
                                      <span className="flex-1 truncate">{localizedName(p, language)}</span>
                                      <span className="ml-2 text-xs text-muted-foreground">{money(p.price)}/{p.unit}</span>
                                    </CommandItem>))}
                                  </CommandGroup>
                                </CommandList>
                              </Command>
                            </PopoverContent>
                          </Popover>
                          <Input id={`name-${line.id}`} aria-label={`Product for item ${index + 1}`} required value={line.productId ? localizedName({ name: line.name, nameTranslations: line.nameTranslations }, language) : line.name} placeholder="Pick or type a name"
                            onChange={e => patchLine(line.id, { name: e.target.value, productId: undefined, purchasePrice: undefined, nameTranslations: undefined, packSize: undefined })} />
                        </div>
                        {!line.productId && line.name.trim() && <div className="flex flex-wrap gap-1 py-1" aria-label={`Matches for item ${index + 1}`}>
                          {matchBillingProducts(line.name, products).candidates.map(p => <Button key={p.id} type="button" size="sm" variant="outline" className="h-auto whitespace-normal text-xs" onClick={() => chooseProduct(line.id, p)}>{localizedName(p, language)} · {money(p.price)}/{p.unit}</Button>)}
                        </div>}
                        {!line.productId && (
                          <Select value={line.unit} onValueChange={unit => patchLine(line.id, { unit: unit as ManualSaleLine['unit'] })}>
                            <SelectTrigger className="mt-1.5 h-8 w-32 text-xs" aria-label={`Sold per for item ${index + 1}`}><SelectValue /></SelectTrigger>
                            <SelectContent>{(units.includes(line.unit) ? units : [line.unit, ...units]).map(unit => <SelectItem key={unit} value={unit}>per {UNIT_LABELS[unit].toLowerCase()}</SelectItem>)}</SelectContent>
                          </Select>
                        )}
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {chipsFor(line.unit).map(chip => (
                            <button key={chip} type="button" className="rounded-full border px-2 py-0.5 text-[11px] hover:bg-accent" onClick={() => patchLine(line.id, { qtyText: chip, budgetText: undefined, amountText: undefined })}>{chip}</button>
                          ))}
                        </div>
                        {line.qtyError ? <p className="mt-1 text-xs text-destructive">{line.qtyError}</p>
                          : line.qtyHint && <p className="mt-1 text-xs text-muted-foreground">{line.qtyHint}{line.lockedTotal !== undefined && ' (amount locked)'}</p>}
                      </td>
                      <td className="p-2">
                        <Input id={`qty-${line.id}`} aria-label={`Qty/Unit for item ${index + 1}`} required className="text-center" value={line.qtyText} placeholder="2 kg, 130 gm" aria-invalid={!!line.qtyError}
                          onChange={e => patchLine(line.id, { qtyText: e.target.value, budgetText: undefined, amountText: undefined })} />
                      </td>
                      <td className="p-2">
                        <Input id={`price-${line.id}`} aria-label={`Rate for item ${index + 1}`} type="number" min="0.01" step="0.01" required className="text-center" value={line.price || ''}
                          onChange={e => patchLine(line.id, { price: e.target.valueAsNumber, amountText: undefined })} />
                        <p className="mt-1 text-center text-[11px] text-muted-foreground">per {line.unit}</p>
                      </td>
                      <td className="p-2">
                        <Input aria-label={`Amount for item ${index + 1}`} data-testid={`line-total-${index + 1}`} inputMode="decimal" className="text-right font-semibold"
                          value={line.amountText ?? (lineTotal(line) ? String(lineTotal(line)) : '')}
                          onChange={e => setAmount(line, e.target.value)} onBlur={() => patchLine(line.id, { amountText: undefined })} />
                      </td>
                      <td className="p-2">
                        <Button type="button" variant="ghost" size="icon" className="text-destructive" title={`Remove item ${index + 1}`} aria-label={`Remove item ${index + 1}`}
                          disabled={input.lines.length === 1} onClick={() => setInput(prev => ({ ...prev, lines: prev.lines.filter(item => item.id !== line.id) }))}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/50 font-bold">
                    <td colSpan={4} className="p-2 text-right">GRAND TOTAL</td>
                    <td className="p-2 text-right" data-testid="grand-total">{preview ? money(preview.total) : '—'}</td><td />
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="gap-2" onClick={() => setInput(prev => ({ ...prev, lines: [...prev.lines, newLine()] }))}><Plus className="h-4 w-4" />Add more item</Button>
              <Button type="button" variant="secondary" className="gap-2" onClick={() => setPickerOpen(true)} disabled={!products.length}><ListChecks className="h-4 w-4" />Select from catalog</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><Label>Existing customer</Label><Select value={input.customerId ?? 'new'} onValueChange={id => {
                const customer = customerStorage.getAll().find(c => c.id === id);
                setInput(prev => ({ ...prev, customerId: customer?.id, customerName: customer?.name ?? '', customerPhone: customer?.phone ?? '' }));
              }}><SelectTrigger aria-label="Existing customer"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="new">New / named customer</SelectItem>{customerStorage.getAll().map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select></div>
              <div><Label htmlFor="manual-phone">Customer phone</Label><Input id="manual-phone" value={input.customerPhone ?? ''} onChange={e => setInput({ ...input, customerPhone: e.target.value })} /></div>
              <div><Label htmlFor="manual-received">Amount Received</Label><Input id="manual-received" type="number" min="0" step="0.01" value={input.receivedAmount ?? ''} placeholder={input.paymentMethod === 'credit' ? '0.00' : preview?.total.toFixed(2) ?? 'Full amount'} onChange={e => setInput({ ...input, receivedAmount: e.target.value === '' ? undefined : Number(e.target.value) })} /></div>
              <div><Label htmlFor="manual-reference">Transaction reference / TID</Label><Input id="manual-reference" value={input.paymentReference ?? ''} onChange={e => setInput({ ...input, paymentReference: e.target.value })} /></div>
              {preview && <div className="flex justify-between font-semibold sm:col-span-2"><span>Receivable Amount</span><span>{money(preview.dueAmount ?? 0)}</span></div>}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="manual-payment">Payment method</Label>
                <PaymentMethodSelect value={input.paymentChannel ?? input.paymentMethod} allowCredit onChange={value => setInput({ ...input, paymentChannel: value, paymentMethod: value === 'credit' ? 'credit' : broadMethod(value) })} />
              </div>
              <div className="space-y-2"><Label htmlFor="manual-discount">Discount ({settings.currency})</Label><Input id="manual-discount" type="number" min="0" step="0.01" required value={Number.isFinite(input.discount) ? input.discount : ''} onChange={e => setInput({ ...input, discount: e.target.valueAsNumber })} /></div>
              <div className="space-y-2"><Label htmlFor="manual-tax">Tax (%)</Label><Input id="manual-tax" type="number" min="0" max="100" step="0.01" required value={Number.isFinite(input.taxRate) ? input.taxRate : ''} onChange={e => setInput({ ...input, taxRate: e.target.valueAsNumber })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="manual-notes">Notes (optional)</Label><Textarea id="manual-notes" value={input.notes} onChange={e => setInput({ ...input, notes: e.target.value })} /></div>
            {preview ? <div className="space-y-1 rounded-md border p-3 text-sm"><div className="flex justify-between"><span>Subtotal ({preview.items.length} items)</span><span>{money(preview.subtotal)}</span></div>{preview.discount > 0 && <div className="flex justify-between"><span>Discount</span><span>−{money(preview.discount)}</span></div>}<div className="flex justify-between"><span>Tax</span><span>{money(preview.tax)}</span></div><div className="flex justify-between border-t pt-1 font-bold"><span>Grand total</span><span>{money(preview.total)}</span></div></div>
              : previewError && <p className="text-xs text-muted-foreground">{previewError}</p>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div><span className="text-xs text-muted-foreground">Total</span><p className="break-all text-lg font-bold">{preview ? money(preview.total) : '—'}</p></div>
            <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save Sale'}</Button></div>
          </div>
        </form>
      </DialogContent>
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="flex max-h-[90dvh] max-w-lg flex-col">
          <DialogHeader><DialogTitle>Select from catalog</DialogTitle><DialogDescription>Tick every item the customer bought, then enter quantities.</DialogDescription></DialogHeader>
          <div className="flex gap-2"><Input placeholder="Search or tap the mic and say a name…" value={pickSearch} onChange={e => setPickSearch(e.target.value)} aria-label="Search catalog" />
            <VoiceSearchButton lang={speechLanguage(language)} onInterim={setPickSearch} onFinal={handleVoice} onError={setVoiceNote} /></div>
          {voiceNote && <p role="status" className="text-xs text-muted-foreground">{voiceNote}</p>}
          {voiceChoices.map((choice, index) => <div key={index} className="rounded-md border p-2">
            <p className="mb-2 text-sm">Choose for “{choice.segment}”</p>
            <div className="flex flex-wrap gap-2">{choice.candidates.map(p => <Button key={p.id} type="button" size="sm" variant="outline" onClick={() => {
              setPicked(prev => [...new Set([...prev, p.id])]); setVoiceChoices(prev => prev.filter(c => c !== choice)); setPickSearch('');
            }}>{localizedName(p, language)} · {money(p.price)}/{p.unit}</Button>)}</div>
          </div>)}
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {pickList.map(p => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-accent">
                <Checkbox checked={picked.includes(p.id)} onCheckedChange={c => setPicked(prev => c ? [...prev, p.id] : prev.filter(x => x !== p.id))} />
                <span className="min-w-0 flex-1 truncate">{localizedName(p, language)}</span>
                <span className="text-xs text-muted-foreground">{money(p.price)}/{p.unit} · Stock {p.stock}</span>
              </label>
            ))}
            {!pickList.length && <p className="p-4 text-center text-sm text-muted-foreground">No products match.</p>}
          </div>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setPickerOpen(false)}>Cancel</Button><Button type="button" disabled={!picked.length} onClick={addPicked}>Add selected ({picked.length})</Button></div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}