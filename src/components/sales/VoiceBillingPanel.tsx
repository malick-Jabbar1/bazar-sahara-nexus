import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, RotateCcw, Send, Square } from "lucide-react";
import type { AppSettings, OrderItem, Product } from "@/types";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { getUnitConversions } from "@/lib/unitConversions";
import { parseVoiceBill, type VoiceCommandResult } from "@/lib/voiceBilling";
import { localizedName, speechLanguage, useProductLanguage } from "@/lib/productLanguage";
import { formatQuantity } from "@/lib/unitConversions";

interface SpeechAlternativeLike { transcript: string }
interface SpeechResultLike extends ArrayLike<SpeechAlternativeLike> { isFinal: boolean }
interface SpeechEventLike extends Event { resultIndex: number; results: ArrayLike<SpeechResultLike> }
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechEventLike) => void) | null;
  onerror: ((event: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

interface VoiceBillingPanelProps {
  products: Product[];
  items: OrderItem[];
  settings: AppSettings;
  autoOpen?: boolean;
  onAddProduct: (product: Product, quantity: number, price: number, soldAs?: string, lineTotal?: number) => boolean;
  onRemoveProduct: (productId: string) => boolean;
  onUpdateQuantity: (productId: string, quantity: number) => boolean;
  onUpdatePrice: (productId: string, price: number) => boolean;
}

export function VoiceBillingPanel({
  products,
  items,
  settings,
  autoOpen = false,
  onAddProduct,
  onRemoveProduct,
  onUpdateQuantity,
  onUpdatePrice,
}: VoiceBillingPanelProps) {
  const [expanded, setExpanded] = useState(autoOpen);
  const [productLanguage] = useProductLanguage();
  const [language, setLanguage] = useState(() => speechLanguage(productLanguage));
  const [batchResults, setBatchResults] = useState<VoiceCommandResult[]>([]);
  useEffect(() => setLanguage(speechLanguage(productLanguage)), [productLanguage]);
  const [status, setStatus] = useState<"idle" | "listening" | "paused">("idle");
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [manualText, setManualText] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [latestResult, setLatestResult] = useState<VoiceCommandResult | null>(null);
  const [notice, setNotice] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const SpeechRecognitionConstructor = typeof window === "undefined"
    ? undefined
    : (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;

  useEffect(() => setExpanded(autoOpen), [autoOpen]);

  const applyOne = useCallback((parsed: VoiceCommandResult): VoiceCommandResult => {
    if (parsed.status !== "ready" || !parsed.product) return parsed;
    const product = parsed.product;
    if (parsed.kind !== "add" && !items.some((item) => item.productId === product.id)) {
      return { ...parsed, status: "needs-confirmation", message: `Add ${product.name} to this sale before changing or removing it.` };
    }
    let applied = false;
    if (parsed.kind === "add" && parsed.quantity !== undefined && parsed.price !== undefined) {
      applied = onAddProduct(product, parsed.quantity, parsed.price, parsed.soldAs, parsed.lineTotal);
    } else if (parsed.kind === "remove") {
      applied = onRemoveProduct(product.id);
    } else if (parsed.kind === "quantity" && parsed.quantity !== undefined) {
      applied = onUpdateQuantity(product.id, parsed.quantity);
    } else if (parsed.kind === "price" && parsed.price !== undefined) {
      applied = onUpdatePrice(product.id, parsed.price);
    }
    if (applied) return parsed;
    return {
      ...parsed,
      status: "needs-confirmation",
      message: parsed.kind === "add"
        ? `There isn’t enough stock to add ${product.name}.`
        : `Add ${product.name} to this sale before changing or removing it.`,
    };
  }, [items, onAddProduct, onRemoveProduct, onUpdateQuantity, onUpdatePrice]);

  const processUtterance = useCallback((utterance: string, forcedProductId?: string) => {
    const parsed = parseVoiceBill(utterance, products, getUnitConversions(settings), forcedProductId);
    setSelectedProductId("");
    setNotice("");
    const applied = parsed.map(applyOne);
    setBatchResults(applied);
    // Keep the first item that still needs attention in focus so the cashier can fix it.
    const pending = applied.find((entry) => entry.status !== "ready");
    setLatestResult(pending ?? applied[applied.length - 1] ?? null);
    if (pending?.segment && applied.length > 1) setManualText(pending.segment);
  }, [products, settings, applyOne]);

  const processRef = useRef(processUtterance);
  processRef.current = processUtterance;

  const startListening = () => {
    if (!SpeechRecognitionConstructor) {
      setNotice("Speech recognition isn’t available in this browser. Type a billing command below instead.");
      return;
    }

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = language;
      recognition.onresult = (event) => {
        let finalText = "";
        let liveText = "";
        for (let index = event.resultIndex; index < event.results.length; index += 1) {
          const result = event.results[index];
          const phrase = result?.[0]?.transcript?.trim() ?? "";
          if (result?.isFinal) finalText += `${phrase} `;
          else liveText += `${phrase} `;
        }
        setInterim(liveText.trim());
        if (finalText.trim()) {
          const utterance = finalText.trim();
          setTranscript((previous) => [previous, utterance].filter(Boolean).join("\n"));
          setManualText(utterance);
          processRef.current(utterance);
        }
      };
      recognition.onerror = (event) => {
        setStatus("paused");
        setNotice(event.error === "not-allowed"
          ? "Microphone permission was blocked. Allow microphone access and try again."
          : "Voice capture stopped. You can resume or type the command.");
      };
      recognition.onend = () => {
        setInterim("");
        setStatus((current) => current === "listening" ? "paused" : current);
      };
      recognitionRef.current = recognition;
      recognition.start();
      setNotice("");
      setStatus("listening");
    } catch {
      setStatus("paused");
      setNotice("Microphone access could not start. Check browser permissions and try again.");
    }
  };

  const pauseListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setStatus("paused");
    setInterim("");
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setStatus("idle");
    setInterim("");
  };

  const clearInput = () => {
    stopListening();
    setTranscript("");
    setManualText("");
    setLatestResult(null);
    setBatchResults([]);
    setSelectedProductId("");
    setNotice("");
  };

  useEffect(() => () => recognitionRef.current?.stop(), []);

  const selectedItem = latestResult?.product
    ? items.find((item) => item.productId === latestResult.product?.id)
    : undefined;

  return (
    <section className="rounded-md border border-border/70 bg-card/70 p-3 sm:p-4" aria-label="Voice billing">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary", status === "listening" && "animate-pulse")}>
            <Mic className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold">Voice billing</h3>
            <p className="truncate text-xs text-muted-foreground" aria-live="polite">
              {status === "listening" ? "Listening" : status === "paused" ? "Paused" : `${items.length} items in this sale`}
            </p>
          </div>
        </div>
        <Button type="button" variant="outline" className="min-h-11 shrink-0 gap-2" onClick={() => setExpanded((value) => !value)}>
          <Mic className="h-4 w-4" />
          {expanded ? "Close" : "Start Voice Billing"}
        </Button>
      </div>

      {expanded && (
        <div className="mt-4 space-y-3 border-t border-border/60 pt-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="space-y-2">
              <Label htmlFor="voice-language">Recognition language</Label>
              <Select value={language} onValueChange={setLanguage}>
                <SelectTrigger id="voice-language" className="min-h-11"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en-PK">English / Roman Urdu</SelectItem>
                  <SelectItem value="ur-PK">Urdu</SelectItem>
                  <SelectItem value="ar-SA">Arabic</SelectItem>
                  <SelectItem value="fa-IR">Persian</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              {status === "listening" ? (
                <>
                  <Button type="button" variant="outline" className="min-h-11 gap-2" onClick={pauseListening} aria-label="Pause voice billing"><Pause className="h-4 w-4" />Pause</Button>
                  <Button type="button" variant="destructive" className="min-h-11 gap-2" onClick={stopListening} aria-label="Stop voice billing"><Square className="h-4 w-4" />Stop</Button>
                </>
              ) : (
                <Button type="button" className="min-h-11 gap-2" onClick={startListening}>
                  {status === "paused" ? <Play className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  {status === "paused" ? "Resume" : "Start listening"}
                </Button>
              )}
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11" onClick={clearInput} aria-label="Clear voice input" title="Clear voice input"><RotateCcw className="h-4 w-4" /></Button>
            </div>
          </div>

          {(transcript || interim) && (
            <div className="rounded-md bg-muted/50 p-3" aria-live="polite">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Recognized speech</p>
              <p className="whitespace-pre-wrap text-sm">{[transcript, interim].filter(Boolean).join(" ")}</p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="voice-manual-text">Billing command</Label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Textarea id="voice-manual-text" value={manualText} onChange={(event) => setManualText(event.target.value)} placeholder="2 kg cheeni, 1 darjan anday aur 100 rupay ka doodh" rows={2} className="min-h-11 text-base" />
              <Button type="button" variant="secondary" className="min-h-11 gap-2 sm:self-end" onClick={() => processUtterance(manualText, selectedProductId || undefined)} disabled={!manualText.trim()}>
                <Send className="h-4 w-4" />Apply
              </Button>
            </div>
          </div>

          {batchResults.length > 1 && (
            <ul className="space-y-1 rounded-md border border-border/70 p-3 text-sm" aria-label="Voice items">
              {batchResults.map((entry, index) => (
                <li key={index} className="flex items-start justify-between gap-3">
                  <span className={cn("min-w-0", entry.status === "ready" ? "text-success" : "text-warning")}>
                    {entry.status === "ready" ? "✓" : "!"} {entry.product ? localizedName(entry.product, productLanguage) : entry.segment}
                    {entry.status === "ready" && entry.quantity !== undefined && entry.product ? ` · ${formatQuantity(entry.quantity)} ${entry.product.unit}${entry.soldAs ? ` (${entry.soldAs})` : ""}` : ` · ${entry.message}`}
                  </span>
                  {entry.status === "ready" && entry.lineTotal !== undefined && (
                    <span className="shrink-0 tabular-nums">{entry.lineTotal.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                  )}
                </li>
              ))}
            </ul>
          )}

          {latestResult && (
            <div className="space-y-3 rounded-md border border-border/70 p-3">
              <p className={cn("text-sm", latestResult.status === "ready" ? "text-success" : "text-warning")} role="status">{latestResult.message}</p>
              {latestResult.status === "ambiguous" && latestResult.candidates?.length > 0 && (
                <div className="flex flex-wrap gap-2" aria-label="Matching products">
                  {latestResult.candidates.map(product => <Button key={product.id} type="button" variant="outline" className="h-auto min-h-11 whitespace-normal text-start" onClick={() => {
                    const parsed = applyOne({ ...parseVoiceBill(latestResult.segment ?? manualText, products, getUnitConversions(settings), product.id)[0], segment: latestResult.segment ?? manualText });
                    setBatchResults(prev => {
                      const next = prev.map(entry => entry === latestResult ? parsed : entry);
                      setLatestResult(next.find(entry => entry.status !== "ready") ?? parsed);
                      return next;
                    });
                  }}>{localizedName(product, productLanguage)} · {settings.currency} {product.price}/{product.unit}</Button>)}
                </div>
              )}
              {(latestResult.status === "not-found" || latestResult.status === "ambiguous") && (
                <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
                  <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                    <SelectTrigger className="min-h-11"><SelectValue placeholder="Choose an inventory item" /></SelectTrigger>
                    <SelectContent>
                      {products.filter((product) => product.isActive && product.stock > 0).map((product) => (
                        <SelectItem key={product.id} value={product.id}>{localizedName(product, productLanguage)} · {product.unit}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" className="min-h-11" disabled={!selectedProductId} onClick={() => processUtterance(latestResult.segment ?? manualText, selectedProductId)}>
                    Use selected item
                  </Button>
                </div>
              )}
              {latestResult.product && latestResult.kind === "add" && latestResult.status === "needs-confirmation" && (
                <p className="text-xs text-muted-foreground">Choose the item from the product list, then confirm quantity and price before adding it.</p>
              )}
              {selectedItem && (
                <div className="grid grid-cols-2 gap-3 text-xs text-muted-foreground">
                  <span>Current quantity: {formatQuantity(selectedItem.quantity)} {latestResult.product?.unit}</span>
                  <span>Current line total: {new Intl.NumberFormat("en-PK", { style: "currency", currency: settings.currency }).format(selectedItem.total)}</span>
                </div>
              )}
            </div>
          )}
          {notice && <p className="text-sm text-destructive" role="alert">{notice}</p>}
        </div>
      )}
    </section>
  );
}