import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { useBusinessType } from '@/hooks/useStore';
import { businessLabel, UNIT_LABELS } from '@/lib/businessTypes';
import { planStarterProducts, productNameKey, starterProducts, type StarterDraft } from '@/lib/starterProducts';
import { productStorage } from '@/lib/storage';
import { syncManager } from '@/lib/syncManager';
import { logAuditEvent } from '@/lib/auditLog';

export function StarterProductPicker({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; onSaved: () => void }) {
  const business = useBusinessType();
  // Each opening starts a fresh checklist, including after a business type change.
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-3xl w-[calc(100%-1rem)] max-h-[90dvh] overflow-y-auto p-4 sm:p-6">
    <DialogHeader><DialogTitle>Starter Product Picker</DialogTitle><DialogDescription>{businessLabel(business)} suggestions only. Select what you sell and enter your real prices and stock. Nothing is added automatically.</DialogDescription></DialogHeader>
    {open && <PickerForm key={business} business={business} onSaved={() => { onSaved(); onOpenChange(false); }} onCancel={() => onOpenChange(false)} />}
  </DialogContent></Dialog>;
}

function PickerForm({ business, onSaved, onCancel }: { business: Parameters<typeof starterProducts>[0]; onSaved: () => void; onCancel: () => void }) {
  const [drafts, setDrafts] = useState<Record<string, StarterDraft>>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const suggestions = starterProducts(business);
  const existing = new Set(productStorage.getAll().map(p => productNameKey(p.name)));
  const selected = Object.values(drafts);
  const update = (name: string, field: keyof Pick<StarterDraft, 'purchasePrice' | 'salePrice' | 'openingStock'>, value: string) => setDrafts(prev => ({ ...prev, [name]: { ...prev[name], [field]: value } }));
  const save = (event: React.FormEvent) => {
    event.preventDefault(); setError(''); setSaving(true);
    try {
      const before = productStorage.getAll();
      const added = planStarterProducts(business, selected, before, () => crypto.randomUUID(), new Date().toISOString());
      // One checked write: no partial catalog and no changes to existing items.
      if (!productStorage.save([...before, ...added])) throw new Error('Products could not be saved on this device. Free some storage and try again.');
      syncManager.syncProducts();
      void logAuditEvent('product_created', { source: 'business_starter_picker', business_type: business, products_added: added.length });
      onSaved();
    } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save products.'); }
    finally { setSaving(false); }
  };
  return <form onSubmit={save} className="space-y-4">
    <p className="text-sm text-muted-foreground">Prices and stock are per displayed unit. Enter 0 only when it is the real value. Rename generic items and add sizes, brands or medicine details in Add Product / Edit.</p>
    {suggestions.map((suggestion, index) => {
      const draft = drafts[suggestion.name], already = existing.has(productNameKey(suggestion.name));
      return <section key={suggestion.name} className="rounded-xl border border-border bg-card/60 p-3 space-y-3">
        <div className="flex items-center gap-3"><Checkbox id={`starter-${index}`} aria-label={`Select ${suggestion.name}`} checked={!!draft} disabled={already || saving} onCheckedChange={checked => { setError(''); setDrafts(prev => { const next = { ...prev }; if (checked) next[suggestion.name] = { ...suggestion, purchasePrice: '', salePrice: '', openingStock: '' }; else delete next[suggestion.name]; return next; }); }} />
          <Label htmlFor={`starter-${index}`} className="flex-1 text-base font-semibold leading-snug">{suggestion.name}<span className="block text-sm text-muted-foreground font-normal">{suggestion.category} · {UNIT_LABELS[suggestion.unit]}{already ? ' · Already in your products' : ''}</span></Label></div>
        {draft && <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{([['purchasePrice', 'Purchase Price'], ['salePrice', 'Sale Price'], ['openingStock', 'Opening Stock']] as const).map(([field, label]) => <div key={field} className="space-y-1"><Label htmlFor={`starter-${index}-${field}`}>{label} / {UNIT_LABELS[suggestion.unit]}</Label><Input id={`starter-${index}-${field}`} aria-label={`${suggestion.name} ${label}`} type="number" inputMode="decimal" min="0" step="any" required disabled={saving} value={draft[field]} onChange={e => update(suggestion.name, field, e.target.value)} /></div>)}</div>}
      </section>;
    })}
    {error && <p role="alert" className="text-destructive">{error}</p>}
    <div className="sticky bottom-0 bg-background border-t border-border pt-3 flex flex-wrap justify-between items-center gap-3"><p className="text-sm">{selected.length} selected</p><div className="flex gap-2"><Button variant="outline" type="button" disabled={saving} onClick={onCancel}>Cancel</Button><Button type="submit" disabled={!selected.length || saving}>{saving ? 'Saving…' : 'Add Selected Products'}</Button></div></div>
  </form>;
}