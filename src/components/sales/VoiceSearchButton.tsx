import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Rec { continuous: boolean; interimResults: boolean; lang: string; start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null; onend: (() => void) | null }
type W = Window & { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec };

/** Mic button that turns speech into text; interim text streams through onInterim, final phrases through onFinal. */
export function VoiceSearchButton({ lang, onInterim, onFinal, onError, label }: { label?: string; lang: string; onInterim: (t: string) => void; onFinal: (t: string) => void; onError: (m: string) => void }) {
  const [listening, setListening] = useState(false);
  const ref = useRef<Rec | null>(null);
  useEffect(() => () => ref.current?.stop(), []);
  const toggle = () => {
    if (listening) { ref.current?.stop(); return; }
    const Ctor = (window as W).SpeechRecognition ?? (window as W).webkitSpeechRecognition;
    if (!Ctor) { onError('Voice search isn’t available in this browser. Please type instead (Chrome works best).'); return; }
    const r = new Ctor();
    r.continuous = true; r.interimResults = true; r.lang = lang;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const text = e.results[i]?.[0]?.transcript?.trim() ?? '';
        if (e.results[i].isFinal) { if (text) onFinal(text); } else onInterim(text);
      }
    };
    r.onerror = (e) => onError(e.error === 'not-allowed' ? 'Microphone permission was denied. Allow the microphone and try again.' : 'Couldn’t hear that. Tap the mic and try again.');
    r.onend = () => setListening(false);
    ref.current = r;
    try { r.start(); setListening(true); onError(''); } catch { onError('Couldn’t start the microphone.'); }
  };
  return (
    <Button type="button" size="icon" variant={listening ? 'destructive' : 'secondary'} onClick={toggle}
      aria-label={listening ? (label ? `Stop ${label}` : 'Stop voice search') : (label ?? 'Voice search')} aria-pressed={listening} className={cn('shrink-0', listening && 'animate-pulse')}>
      {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
    </Button>
  );
}
