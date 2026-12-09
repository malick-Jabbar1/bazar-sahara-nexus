import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Save, Trash2 } from 'lucide-react';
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

const units: ManualSaleLine['unit'][] = ['piece', 'kg', 'gram', 'liter', 'dozen', 'packet', 'box', 'carton', 'meter'];
const newLine = (): ManualSaleLine => ({ id: generateId(), name: '', quantity: 1, unit: 'piece', price: 0 });
const initialInput = (): ManualSaleInput => ({
  lines: [newLine()], date: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
  customerName: '', paymentMethod: 'cash', discount: 0,
  taxRate: settingsStorage.get().taxRate, notes: '',
});

export function ManualSaleForm({ open, onOpenChange, onSaleCreated }: {
  open: boolean; onOpenChange: (open: boolean) => void; onSaleCreated: () => void;
}) {
  const [input, setInput] = useState<ManualSaleInput>(initialInput);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const settings = settingsStorage.get();
  const money = (amount: number) => new Intl.NumberFormat('en-PK', { style: 'currency', currency: settings.currency }).format(amount);

  useEffect(() => {
    if (open) { setInput(initialInput()); setError(''); setSaving(false); }
  }, [open]);

  const patchLine = (id: string, patch: Partial<ManualSaleLine>) => setInput(prev => ({
    ...prev, lines: prev.lines.map(line => line.id === id ? { ...line, ...patch } : line),
  }));
  let preview: ReturnType<typeof buildManualSale> | undefined;
  try { preview = buildManualSale(input, 'preview'); } catch { /* incomplete fields */ }

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError('');
    try {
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
      <DialogContent className="flex max-h-[100dvh] w-full max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:max-h-[90dvh]">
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
            <div className="space-y-4">
              {input.lines.map((line, index) => (
                <fieldset key={line.id} className="min-w-0 space-y-3 border-b pb-4">
                  <legend className="mb-2 text-sm font-semibold">Item {index + 1}</legend>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 space-y-1"><Label htmlFor={`name-${line.id}`}>Item name</Label>
                      <Input id={`name-${line.id}`} required value={line.name} onChange={e => patchLine(line.id, { name: e.target.value })} />
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="mt-5 shrink-0 text-destructive" title={`Remove item ${index + 1}`} aria-label={`Remove item ${index + 1}`}
                      disabled={input.lines.length === 1} onClick={() => setInput(prev => ({ ...prev, lines: prev.lines.filter(item => item.id !== line.id) }))}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="space-y-1"><Label htmlFor={`qty-${line.id}`}>Quantity</Label><Input id={`qty-${line.id}`} type="number" min="0.001" step="0.001" required value={line.quantity || ''} onChange={e => patchLine(line.id, { quantity: e.target.valueAsNumber })} /></div>
                    <div className="space-y-1"><Label htmlFor={`unit-${line.id}`}>Unit</Label>
                      <Select value={line.unit} onValueChange={unit => patchLine(line.id, { unit: unit as ManualSaleLine['unit'] })}>
                        <SelectTrigger id={`unit-${line.id}`}><SelectValue /></SelectTrigger><SelectContent>{units.map(unit => <SelectItem key={unit} value={unit}>{unit}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1"><Label htmlFor={`price-${line.id}`}>Unit price</Label><Input id={`price-${line.id}`} type="number" min="0.01" step="0.01" required value={line.price || ''} onChange={e => patchLine(line.id, { price: e.target.valueAsNumber })} /></div>
                    <div className="space-y-1"><span className="text-sm font-medium">Line total</span><p className="flex min-h-10 items-center break-all text-sm font-semibold">{money(Number.isFinite(line.quantity * line.price) ? line.quantity * line.price : 0)}</p></div>
                  </div>
                </fieldset>
              ))}
              <Button type="button" variant="outline" className="gap-2" onClick={() => setInput(prev => ({ ...prev, lines: [...prev.lines, newLine()] }))}><Plus className="h-4 w-4" />Add item</Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2"><Label htmlFor="manual-payment">Payment method</Label>
                <Select value={input.paymentMethod} onValueChange={value => setInput({ ...input, paymentMethod: value as ManualSaleInput['paymentMethod'] })}>
                  <SelectTrigger id="manual-payment"><SelectValue /></SelectTrigger><SelectContent>
                    <SelectItem value="cash">Cash</SelectItem><SelectItem value="card">Card</SelectItem><SelectItem value="bank">Bank</SelectItem><SelectItem value="mobile">Mobile</SelectItem><SelectItem value="credit">Khata / Credit (unpaid)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2"><Label htmlFor="manual-discount">Discount ({settings.currency})</Label><Input id="manual-discount" type="number" min="0" step="0.01" required value={Number.isFinite(input.discount) ? input.discount : ''} onChange={e => setInput({ ...input, discount: e.target.valueAsNumber })} /></div>
              <div className="space-y-2"><Label htmlFor="manual-tax">Tax (%)</Label><Input id="manual-tax" type="number" min="0" max="100" step="0.01" required value={Number.isFinite(input.taxRate) ? input.taxRate : ''} onChange={e => setInput({ ...input, taxRate: e.target.valueAsNumber })} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="manual-notes">Notes (optional)</Label><Textarea id="manual-notes" value={input.notes} onChange={e => setInput({ ...input, notes: e.target.value })} /></div>
            {preview && <div className="space-y-1 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{money(preview.subtotal)}</span></div><div className="flex justify-between"><span>Tax</span><span>{money(preview.tax)}</span></div></div>}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div><span className="text-xs text-muted-foreground">Total</span><p className="break-all text-lg font-bold">{preview ? money(preview.total) : '—'}</p></div>
            <div className="flex gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? 'Saving…' : 'Save Sale'}</Button></div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}