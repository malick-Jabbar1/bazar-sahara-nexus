import { useState } from 'react';
import type { Order } from '@/types';
import { getStoreBrand } from '@/lib/storeBrand';
import { settingsStorage } from '@/lib/storage';
import { saleShareText, whatsappSaleLink, telegramSaleLink } from '@/lib/saleSharing';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Copy, Share2 } from 'lucide-react';
import { toast } from 'sonner';
export function SaleShareActions({ order }: { order: Order }) {
  const [target, setTarget] = useState<string | null>(null);
  const currency = settingsStorage.get().currency;
  const text = saleShareText(order, getStoreBrand().name, currency);
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success('Bill copied. Paste it into your chosen chat.'); } catch { toast.error('Copy is unavailable. Select and copy the preview text.'); } };
  const share = async () => {
    if (target === 'WhatsApp' || target === 'Telegram') {
      const url = target === 'WhatsApp' ? whatsappSaleLink(text, order.customerPhone, currency) : telegramSaleLink(text);
      if (!window.open(url, '_blank', 'noopener,noreferrer')) toast.info('If the chat did not open, copy the bill and paste it into the app.');
    } else if (navigator.share) {
      try { await navigator.share({ title: `Bill ${order.orderNumber}`, text }); } catch (e) { if ((e as Error).name !== 'AbortError') { toast.info('Sharing is unavailable. Copy the bill and paste it into Imo.'); } }
    } else { await copy(); }
  };
  return <><DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="gap-1" aria-label={`Share sale ${order.orderNumber}`}><Share2 size={16}/>Share</Button></DropdownMenuTrigger><DropdownMenuContent align="end">{['WhatsApp','Imo','Telegram'].map(name => <DropdownMenuItem key={name} onSelect={() => setTarget(name)}>Share to {name}</DropdownMenuItem>)}</DropdownMenuContent></DropdownMenu>
    <Dialog open={!!target} onOpenChange={v => !v && setTarget(null)}><DialogContent className="max-h-[90svh] overflow-auto"><DialogHeader><DialogTitle>Share to {target}</DialogTitle><DialogDescription>Review the bill before sharing. You choose the recipient and send it yourself; nothing is sent automatically.</DialogDescription></DialogHeader><Textarea aria-label="Bill sharing preview" readOnly value={text} rows={8} style={{ height: "12rem", maxHeight: "40svh" }}/>{target === 'Imo' && <p className="text-sm text-muted-foreground">Choose Imo in your phone's share menu if available. Otherwise copy the bill, open Imo and paste it into the chosen chat.</p>}<div className="flex flex-wrap gap-2"><Button onClick={share}>Continue to {target === 'Imo' ? 'phone share menu' : target}</Button><Button variant="outline" onClick={copy}><Copy size={16} className="mr-2"/>Copy bill</Button></div></DialogContent></Dialog></>;
}
