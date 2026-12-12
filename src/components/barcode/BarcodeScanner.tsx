import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats as F } from 'html5-qrcode';
import { scannedCode } from '@/lib/barcodeLabels';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Camera, Flashlight, Keyboard, ScanLine } from 'lucide-react';

interface BarcodeScannerProps {
  open: boolean; onOpenChange: (open: boolean) => void;
  onScan: (barcode: string) => boolean | void;
  allowContinuous?: boolean;
}
export function BarcodeScanner({ open, onOpenChange, onScan, allowContinuous = false }: BarcodeScannerProps) {
  const id = `barcode-reader-${useId().replace(/:/g, '')}`;
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState('camera');
  const [manual, setManual] = useState('');
  const [scanning, setScanning] = useState(false);
  const [continuous, setContinuous] = useState(allowContinuous);
  const [notice, setNotice] = useState('');
  const [last, setLast] = useState('');
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torch, setTorch] = useState(false);
  const scannerRef = useRef<Html5Qrcode>();
  const callbacks = useRef({ onScan, onOpenChange, continuous });
  callbacks.current = { onScan, onOpenChange, continuous };
  const queue = useRef(Promise.resolve());
  const audio = useRef<AudioContext>();
  const feedback = () => {
    navigator.vibrate?.(70);
    try {
      if (audio.current?.state !== 'running') return;
      const osc = audio.current.createOscillator(), gain = audio.current.createGain();
      osc.connect(gain); gain.connect(audio.current.destination); osc.frequency.value = 880;
      gain.gain.setValueAtTime(.08, audio.current.currentTime); gain.gain.exponentialRampToValueAtTime(.001, audio.current.currentTime + .12);
      osc.start(); osc.stop(audio.current.currentTime + .12);
    } catch { /* Sound is optional. */ }
  };
  const accept = (code: string) => {
    if (callbacks.current.onScan(code) === false) { setNotice('Item not added. Check the barcode and available stock.'); return; }
    setNotice(''); setLast(code); feedback();
    if (!callbacks.current.continuous) callbacks.current.onOpenChange(false);
  };
  const acceptRef = useRef(accept); acceptRef.current = accept;
  useEffect(() => {
    if (!open || tab !== 'camera' || !ready) return;
    let cancelled = false;
    let scanner: Html5Qrcode | undefined;
    let running = false;
    let lastCode = '', lastAt = 0;
    setNotice(''); setScanning(false); setTorch(false); setTorchAvailable(false);
    queue.current = queue.current.then(async () => {
      if (cancelled) return;
      try {
        scanner = new Html5Qrcode(id, { verbose: false, formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39, F.QR_CODE], useBarCodeDetectorIfSupported: true }); scannerRef.current = scanner;
        await scanner.start({ facingMode: 'environment' }, { fps: 15, qrbox: (w, h) => ({width: Math.max(150, Math.floor(w * .9)), height: Math.max(100, Math.floor(h * .6))}), videoConstraints: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 }, advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet] } }, raw => {
          const code = scannedCode(raw);
          if (cancelled) return;
          const now = Date.now();
          if (code === lastCode && now-lastAt < 1600) { lastAt = now; return; }
          lastCode = code; lastAt = now; acceptRef.current(code);
        }, () => {});
        running = true;
        if (cancelled) { await scanner.stop(); running = false; scanner.clear(); return; }
        setScanning(true);
        const caps = scanner.getRunningTrackCapabilities() as MediaTrackCapabilities & {torch?: boolean};
        setTorchAvailable(caps.torch === true);
      } catch {
        if (!cancelled) { setNotice('Camera unavailable. Allow camera access, or use Manual Entry.'); setScanning(false); }
      }
    });
    return () => {
      cancelled = true;
      queue.current = queue.current.then(async () => {
        if (scanner && running) { try { await scanner.stop(); scanner.clear(); } catch { /* Track may already be stopped. */ } }
        if (scannerRef.current === scanner) scannerRef.current = undefined;
      });
    };
  }, [open, tab, ready, id]);
  useEffect(() => () => { void audio.current?.close(); }, []);
  const enableSound = async () => {
    try { audio.current ??= new AudioContext(); await audio.current.resume(); } catch { setNotice('Sound is unavailable on this device.'); }
  };
  const toggleTorch = async () => {
    try { await scannerRef.current?.applyVideoConstraints({advanced: [{torch: !torch} as MediaTrackConstraintSet]}); setTorch(!torch); }
    catch { setNotice('This camera cannot change its flashlight.'); }
  };
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-full max-w-2xl flex-col overflow-y-auto rounded-none sm:h-auto sm:max-h-[90dvh] sm:rounded-lg">
      <DialogHeader><DialogTitle className="flex items-center gap-2"><ScanLine className="h-5 w-5" />Scan Barcode</DialogTitle>
        <DialogDescription>Use your rear camera, a USB scanner, or type a barcode.</DialogDescription></DialogHeader>
      {allowContinuous && <div className="flex items-center gap-2"><Switch id={`${id}-continuous`} checked={continuous} onCheckedChange={setContinuous} /><Label htmlFor={`${id}-continuous`}>Continuous scanning</Label></div>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="grid w-full grid-cols-2"><TabsTrigger value="camera"><Camera className="mr-2 h-4 w-4" />Camera Scanner</TabsTrigger><TabsTrigger value="manual"><Keyboard className="mr-2 h-4 w-4" />Manual Entry</TabsTrigger></TabsList>
        <TabsContent value="camera" className="space-y-3">
          <div id={id} ref={node => setReady(!!node)} className="min-h-[300px] overflow-hidden rounded-lg border-2 border-primary/40" />
          <p className="text-center text-sm text-muted-foreground">{scanning ? 'Hold the barcode inside the viewfinder. Move it away before scanning again.' : 'Starting rear camera…'}</p>
          <div className="flex gap-2"><Button type="button" variant="outline" onClick={enableSound}>Enable scan sound</Button>{torchAvailable && <Button type="button" variant="outline" onClick={toggleTorch}><Flashlight className="mr-2 h-4 w-4" />Flashlight {torch ? 'off' : 'on'}</Button>}</div>
        </TabsContent>
        <TabsContent value="manual"><form className="space-y-3" onSubmit={e => {e.preventDefault(); if (manual.trim()) {accept(scannedCode(manual)); setManual('');}}}>
          <Label htmlFor={`${id}-manual`}>Barcode Number</Label><Input id={`${id}-manual`} autoFocus value={manual} onChange={e => setManual(e.target.value)} placeholder="Scan or enter barcode number" /><Button type="submit" className="w-full" disabled={!manual.trim()}>Submit Barcode</Button>
        </form></TabsContent>
      </Tabs>
      {last && <p role="status" className="text-sm text-success">Added barcode: {last}</p>}
      {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
      <Button type="button" variant="outline" className="mt-auto" onClick={() => onOpenChange(false)}>Done scanning</Button>
    </DialogContent>
  </Dialog>;
}
