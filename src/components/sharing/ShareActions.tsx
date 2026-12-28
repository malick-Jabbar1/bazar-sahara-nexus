import { useState } from 'react';
import { Copy, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { whatsappSaleLink, telegramSaleLink } from '@/lib/saleSharing';
import { toast } from 'sonner';

type Platform = 'WhatsApp' | 'Imo' | 'Telegram';
function ShareSymbol({ platform }: { platform: Platform }) {
  if (platform === 'Telegram') return <Send className="h-5 w-5" aria-hidden="true" />;
  if (platform === 'Imo') return <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true"><path d="M27 15a11 11 0 0 1-16 10l-7 3 2-7A11 11 0 1 1 27 15Z" fill="none" stroke="currentColor" strokeWidth="2"/><text x="6.5" y="19" fill="currentColor" fontSize="11" fontWeight="bold">imo</text></svg>;
  return <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true"><path d="M27 15.5A11.5 11.5 0 0 1 10 25.6L4 28l2-6A11.5 11.5 0 1 1 27 15.5Z" fill="none" stroke="currentColor" strokeWidth="2"/><path d="m11 9 2 4-1.5 1c1.2 2.5 2.6 3.9 5.2 5l1.3-1.5 4 2c-.3 3-2.8 3.2-4.6 2.5-4.6-1.8-8.9-6.2-9.3-10C7.9 10 9.1 8.7 11 9Z" fill="currentColor"/></svg>;
}

/** Every external share is explicit and reviewable. No hosted receipt link is created. */
export function ShareActions({ text, title, phone, currency = 'PKR', disabled = false }: { text: string; title: string; phone?: string; currency?: string; disabled?: boolean }) {
  const [target, setTarget] = useState<Platform | null>(null);
  const [sending, setSending] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success('Copied. Paste into your chosen chat.'); } catch { toast.error('Copy is unavailable. Select and copy the preview text.'); } };
  const share = async () => {
    if (sending) return;
    if (target === 'WhatsApp' || target === 'Telegram') {
      const url = target === 'WhatsApp' ? whatsappSaleLink(text, phone, currency) : telegramSaleLink(text);
      if (!window.open(url, '_blank', 'noopener,noreferrer')) toast.info('If the chat did not open, copy the preview and paste it into the app.');
    } else if (navigator.share) {
      setSending(true);
      try { await navigator.share({ title, text }); } catch (e) { if ((e as Error).name !== 'AbortError') toast.info('Choose Copy, then paste into Imo.'); } finally { setSending(false); }
    } else { await copy(); }
  };
  return <><div className="inline-flex flex-wrap items-center gap-1" role="group" aria-label={`Share ${title}`}>
    {(['WhatsApp', 'Imo', 'Telegram'] as const).map(platform => <Tooltip key={platform}><TooltipTrigger asChild><Button type="button" size="icon" variant="outline" className="h-11 w-11 shrink-0 text-gold border-primary/30 hover:bg-primary/15" disabled={disabled || !text.trim()} aria-label={`Share ${title} to ${platform}`} onClick={() => setTarget(platform)}><ShareSymbol platform={platform}/></Button></TooltipTrigger><TooltipContent>Share to {platform}</TooltipContent></Tooltip>)}
  </div><Dialog open={!!target} onOpenChange={v => !v && setTarget(null)}><DialogContent className="max-h-[90svh] overflow-auto"><DialogHeader><DialogTitle>Share to {target}</DialogTitle><DialogDescription>Review {title} before sharing. You choose the recipient and send it yourself; nothing is sent automatically.</DialogDescription></DialogHeader><Textarea aria-label="Sharing preview" readOnly value={text} rows={8} style={{ height: '12rem', maxHeight: '40svh' }}/>{target === 'Imo' && <p className="text-sm text-muted-foreground">Choose Imo in your phone's share menu if available. Otherwise copy the preview, open Imo and paste into the chosen chat.</p>}<div className="flex flex-wrap gap-2"><Button disabled={sending} onClick={share}>Continue to {target === 'Imo' ? 'phone share menu' : target}</Button><Button variant="outline" onClick={copy}><Copy size={16} className="mr-2"/>Copy</Button></div></DialogContent></Dialog></>;
}
