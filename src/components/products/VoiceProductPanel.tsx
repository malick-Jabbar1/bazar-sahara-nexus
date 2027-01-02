import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { VoiceSearchButton } from '@/components/sales/VoiceSearchButton';
import { parseVoiceProductDraft, type VoiceProductDraft } from '@/lib/voiceProductDraft';
import { useBusinessType } from '@/hooks/useStore';

export function VoiceProductPanel({ categories, onApply }: { categories: string[]; onApply: (draft: VoiceProductDraft) => void }) {
  const [text, setText] = useState('');
  const [interim, setInterim] = useState('');
  const [language, setLanguage] = useState('ur-PK');
  const [error, setError] = useState('');
  const business = useBusinessType();
  const result = useMemo(() => parseVoiceProductDraft(text, categories, business), [text, categories, business]);
  return <section className="rounded-lg border border-primary/30 bg-primary/5 p-3 space-y-3" aria-label="Voice product draft"><h3 className="font-bold text-gold">Add product by voice</h3><p className="text-sm text-muted-foreground">Say field names and values. Example: “Name Sultan Oil, unit kg, sale price 500, purchase price 450, stock 32, pack size 16”. Urdu: “نام چینی، یونٹ کلو، قیمت 150، اسٹاک 20”. Review before applying; nothing saves automatically.</p><div className="flex items-center gap-2"><Select value={language} onValueChange={setLanguage}><SelectTrigger className="w-48" aria-label="Product voice language"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="ur-PK">Urdu</SelectItem><SelectItem value="en-PK">English / Roman Urdu</SelectItem></SelectContent></Select><VoiceSearchButton label="Product voice input" lang={language} onInterim={setInterim} onFinal={t => { setText(prev => prev ? `${prev}, ${t}` : t); setInterim(''); }} onError={setError}/></div><p className="text-xs text-muted-foreground">Tap the microphone to start or stop. Recognition depends on your browser and may need internet. You can always type instead.</p>{interim && <p aria-live="polite" dir="auto">{interim}</p>}{error && <p role="alert" className="text-destructive">{error}</p>}<Label htmlFor="voice-product-text">Spoken product details</Label><Textarea id="voice-product-text" dir="auto" value={text} onChange={e => setText(e.target.value)} placeholder="Speak or type field names and values…"/>{text.trim() && <><dl className="grid grid-cols-2 gap-2 text-sm">{Object.entries(result.draft).map(([key,value]) => <div key={key}><dt className="text-muted-foreground">{({ name: 'Product name', nameUr: 'Urdu name', unit: 'Unit', price: 'Sale Price', cost: 'Purchase Price', stock: 'Stock', packSize: 'Pack size', category: 'Category', sku: 'SKU', barcode: 'Barcode' } as Record<string,string>)[key]}</dt><dd dir="auto" className="font-semibold text-gold break-words">{value}</dd></div>)}</dl>{result.warnings.map((w,i) => <p key={i} className="text-sm text-destructive">{w}</p>)}</>}<Button type="button" disabled={!Object.keys(result.draft).length} onClick={() => onApply(result.draft)}>Apply voice draft to form</Button><p className="text-xs text-muted-foreground">Only recognized fields replace current form values. Check product name, prices, stock and required fields, then press Save.</p></section>;
}
