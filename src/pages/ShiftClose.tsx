import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import { Calculator, Printer, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ShareActions } from "@/components/sharing/ShareActions";
import { useAuth } from "@/hooks/useAuth";
import { useStoreBrand } from "@/hooks/useStore";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { canAccessRoute } from "@/lib/roleAccess";
import { formatCurrency } from "@/lib/currencies";
import { expenseStorage, returnStorage, settingsStorage } from "@/lib/storage";
import { receivableStorage } from "@/lib/receivableStorage";
import { supplierPayableStorage } from "@/lib/supplierPayableStorage";
import { shiftStorage } from "@/lib/shiftStorage";
import { addCashMovement, cashDifference, closeShift, differenceLabel, openShift, shiftReportText, summarizeShift, type Shift, type ShiftSummary } from "@/lib/shiftClose";
import { toast } from "sonner";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

function SummaryRows({ shift, summary, fmt }: { shift: Shift; summary: ShiftSummary; fmt: (n: number) => string }) {
  const rows: [string, string, boolean?][] = [
    ["Opening cash", fmt(shift.openingCash)],
    ["+ Cash received on sales", fmt(summary.cashSales)],
    ["+ Receivable Amount collected in cash", fmt(summary.cashCollections)],
    ["+ Cash added", fmt(summary.cashAdded)],
    ["− Cash expenses paid", fmt(summary.cashExpenses)],
    ["− Cash refunds", fmt(summary.cashRefunds)],
    ["− Cash paid to suppliers", fmt(summary.supplierCash)],
    ["− Cash taken out", fmt(summary.cashTakenOut)],
    ["Expected cash in drawer", fmt(summary.expectedCash), true],
  ];
  return <dl className="space-y-1">{rows.map(([label, value, strong]) => <div key={label} className={`flex items-baseline justify-between gap-3 ${strong ? "border-t border-border/60 pt-2 text-lg font-bold text-gold" : ""}`}><dt>{label}</dt><dd className="shrink-0 tabular-nums">{value}</dd></div>)}</dl>;
}

export default function ShiftClose() {
  const { displayName, user, role } = useAuth();
  const brand = useStoreBrand();
  const who = displayName || user?.email || "Staff";
  const currency = settingsStorage.get().currency;
  const fmt = useCallback((n: number) => formatCurrency(n, currency), [currency]);
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick(t => t + 1), []);
  useRealtimeSync("dashboard", refresh);
  useEffect(() => {
    const events = ["receivables-changed", "supplier-ledger-changed", "focus"];
    events.forEach(e => window.addEventListener(e, refresh));
    return () => events.forEach(e => window.removeEventListener(e, refresh));
  }, [refresh]);

  const [opening, setOpening] = useState("");
  const [moveType, setMoveType] = useState<"in" | "out">("out");
  const [moveAmount, setMoveAmount] = useState("");
  const [moveReason, setMoveReason] = useState("");
  const [counted, setCounted] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [printing, setPrinting] = useState<Shift | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const print = useReactToPrint({ contentRef: printRef, documentTitle: "Shift-Close-Report", pageStyle: "@page { size: 80mm auto; margin: 4mm; }" });

  const state = useMemo(() => {
    void tick;
    try {
      const shifts = shiftStorage.getAll();
      const open = shifts.find(s => !s.closedAt);
      const summary = open ? summarizeShift(open, {
        orders: receivableStorage.getOrders(), payments: receivableStorage.getAll(), expenses: expenseStorage.getAll(),
        returns: returnStorage.getAll(), supplierEntries: supplierPayableStorage.getAll(), currency,
      }, new Date().toISOString()) : undefined;
      return { open, summary, closed: shifts.filter(s => s.closedAt).sort((a, b) => b.closedAt!.localeCompare(a.closedAt!)), error: "" };
    } catch (e) { return { open: undefined, summary: undefined, closed: [] as Shift[], error: e instanceof Error ? e.message : "Shift records could not be read." }; }
  }, [tick, currency]);
  const { open, summary } = state;

  let difference: number | undefined, countError = "";
  if (summary && counted.trim()) { try { difference = cashDifference(counted, summary.expectedCash); } catch (e) { countError = (e as Error).message; } }

  const act = (work: () => void, done: string) => { try { work(); refresh(); toast.success(done); return true; } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save."); return false; } };
  const start = () => { if (act(() => shiftStorage.open(openShift(opening, who, new Date().toISOString(), crypto.randomUUID())), "Shift opened.")) setOpening(""); };
  const move = () => { if (open && act(() => shiftStorage.replaceOpen(addCashMovement(open, moveType, moveAmount, moveReason, who, new Date().toISOString(), crypto.randomUUID())), moveType === "in" ? "Cash added to the drawer record." : "Cash taken out recorded.")) { setMoveAmount(""); setMoveReason(""); } };
  const askClose = () => {
    if (!open || !summary) return;
    try { const d = cashDifference(counted, summary.expectedCash); if (d !== 0 && !note.trim()) throw new Error(`The drawer is ${d < 0 ? "short" : "over"}. Write the reason before closing.`); setConfirming(true); }
    catch (e) { toast.error((e as Error).message); }
  };
  const close = () => {
    if (!open) return;
    const ok = act(() => {
      const now = new Date().toISOString();
      // Recomputed at the moment of closing so a sale made while the dialog was open is included.
      const final = summarizeShift(open, { orders: receivableStorage.getOrders(), payments: receivableStorage.getAll(), expenses: expenseStorage.getAll(), returns: returnStorage.getAll(), supplierEntries: supplierPayableStorage.getAll(), currency }, now);
      if (final.expectedCash !== summary?.expectedCash) throw new Error("New records were saved while you were closing. Check the updated expected cash and close again.");
      shiftStorage.replaceOpen(closeShift(open, final, counted, note, who, now));
    }, "Shift closed and report saved.");
    setConfirming(false);
    if (ok) { setCounted(""); setNote(""); }
  };
  const printShift = (shift: Shift) => { setPrinting(shift); setTimeout(() => print(), 50); };

  return (
    <div className="space-y-6 bg-gradient-sales p-4 sm:p-6 rounded-xl backdrop-blur-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-bold"><Calculator className="h-7 w-7" />Shift Close</h1>
          <p className="text-muted-foreground">Count the drawer against what the records say should be there.</p>
        </div>
        <Button variant="outline" className="min-h-11 gap-2" onClick={refresh}><RefreshCw className="h-4 w-4" />Refresh</Button>
      </div>

      {state.error && <p role="alert" className="rounded-md border border-destructive p-3 text-destructive">{state.error}</p>}

      {!state.error && !open && <Card>
        <CardHeader><CardTitle>Open a shift</CardTitle><CardDescription>Count the cash already in the drawer before the first sale.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          <div className="max-w-xs"><Label htmlFor="opening-cash">Opening cash ({currency})</Label><Input id="opening-cash" inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} placeholder="0" /></div>
          <Button className="min-h-11" onClick={start}>Open Shift</Button>
        </CardContent>
      </Card>}

      {open && summary && <>
        <Card>
          <CardHeader><CardTitle className="flex flex-wrap items-center gap-2">Current shift <Badge>Open</Badge></CardTitle><CardDescription>Opened {when(open.openedAt)} by {open.openedBy}</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-md border border-border/60 p-3"><p className="text-sm text-muted-foreground">Bills</p><p className="text-xl font-bold">{summary.bills}</p></div>
              <div className="rounded-md border border-border/60 p-3"><p className="text-sm text-muted-foreground">Sales</p><p className="text-xl font-bold">{fmt(summary.sales)}</p></div>
              <div className="rounded-md border border-border/60 p-3"><p className="text-sm text-muted-foreground">Other methods received</p><p className="text-xl font-bold">{fmt(summary.otherSales + summary.otherCollections)}</p></div>
            </div>
            <SummaryRows shift={open} summary={summary} fmt={fmt} />
            <p className="text-sm text-muted-foreground">Receivable Amount still unpaid on this shift's bills: {fmt(summary.receivable)}. Cash expenses come from paid cash entries in {canAccessRoute(role, "/expenses") ? <Link className="underline" to="/expenses">Expenses</Link> : "Expenses"}.</p>
            <p className="text-sm text-muted-foreground">This counts every record saved in this store on this device since the shift opened, including records synced from your other devices. If you run more than one cash drawer, count them together.</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Cash added or taken out</CardTitle><CardDescription>Record cash handed to the owner, bank deposits or change brought in, so it is not counted as short or over.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2" role="group" aria-label="Cash movement type">
              <Button type="button" className="min-h-11" variant={moveType === "out" ? "default" : "outline"} aria-pressed={moveType === "out"} onClick={() => setMoveType("out")}>Cash taken out</Button>
              <Button type="button" className="min-h-11" variant={moveType === "in" ? "default" : "outline"} aria-pressed={moveType === "in"} onClick={() => setMoveType("in")}>Cash added</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr_auto] sm:items-end">
              <div><Label htmlFor="move-amount">Amount ({currency})</Label><Input id="move-amount" inputMode="decimal" value={moveAmount} onChange={e => setMoveAmount(e.target.value)} /></div>
              <div><Label htmlFor="move-reason">Reason</Label><Input id="move-reason" maxLength={120} value={moveReason} onChange={e => setMoveReason(e.target.value)} placeholder="e.g. Given to owner" /></div>
              <Button className="min-h-11" variant="outline" onClick={move}>Save</Button>
            </div>
            {open.movements.length > 0 && <ul className="space-y-1 text-sm">{open.movements.map(m => <li key={m.id} className="flex justify-between gap-3 border-b border-border/40 py-1"><span>{m.type === "in" ? "Added" : "Taken out"} · {m.reason} · {when(m.at)}</span><span className="shrink-0 tabular-nums">{fmt(m.amount)}</span></li>)}</ul>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Close shift</CardTitle><CardDescription>Count the notes and coins in the drawer and enter the total. A closed report cannot be edited.</CardDescription></CardHeader>
          <CardContent className="space-y-3">
            <div className="max-w-xs"><Label htmlFor="counted-cash">Counted cash ({currency})</Label><Input id="counted-cash" inputMode="decimal" value={counted} onChange={e => setCounted(e.target.value)} /></div>
            {countError && <p role="alert" className="text-destructive">{countError}</p>}
            {difference !== undefined && <p data-testid="shift-difference" className={`text-lg font-bold ${difference === 0 ? "text-success" : "text-destructive"}`}>{differenceLabel(difference)}{difference !== 0 && `: ${fmt(Math.abs(difference))}`}</p>}
            <div><Label htmlFor="close-note">Note{difference ? " (required: reason for the difference)" : " (optional)"}</Label><Textarea id="close-note" maxLength={300} rows={2} value={note} onChange={e => setNote(e.target.value)} /></div>
            <div className="flex flex-wrap items-center gap-2">
              <Button className="min-h-11" onClick={askClose}>Close Shift</Button>
              <ShareActions title="shift so far" text={shiftReportText(open, summary, brand.name, fmt, when)} currency={currency} />
            </div>
          </CardContent>
        </Card>
      </>}

      <Card>
        <CardHeader><CardTitle>Closed shift reports</CardTitle><CardDescription>Saved on this device and included in Backup &amp; Restore.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {state.closed.length === 0 && <p className="text-muted-foreground">No closed shifts yet.</p>}
          {state.closed.map(shift => shift.summary && <div key={shift.id} data-testid="closed-shift" className="space-y-2 rounded-md border border-border/60 p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="font-semibold">{when(shift.openedAt)} → {when(shift.closedAt!)}</p><p className="text-sm text-muted-foreground">Opened by {shift.openedBy} · Closed by {shift.closedBy} · {shift.summary.bills} bills · Sales {fmt(shift.summary.sales)}</p></div>
              <Badge variant={shift.difference === 0 ? "secondary" : "destructive"}>{differenceLabel(shift.difference ?? 0)}{shift.difference ? ` ${fmt(Math.abs(shift.difference))}` : ""}</Badge>
            </div>
            <p className="text-sm">Expected {fmt(shift.summary.expectedCash)} · Counted {fmt(shift.countedCash ?? 0)}{shift.note ? ` · ${shift.note}` : ""}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" className="min-h-11 gap-2" onClick={() => printShift(shift)}><Printer className="h-4 w-4" />Print</Button>
              <ShareActions title="shift report" text={shiftReportText(shift, shift.summary, brand.name, fmt, when)} currency={currency} />
            </div>
          </div>)}
        </CardContent>
      </Card>

      <div style={{ display: "none" }}><div ref={printRef} style={{ color: "black", background: "white", fontFamily: "Arial, sans-serif", fontSize: 12, width: "70mm", padding: "2mm" }}>
        {printing?.summary && <><pre style={{ whiteSpace: "pre-wrap", fontFamily: "inherit", margin: 0 }}>{shiftReportText(printing, printing.summary, brand.name, fmt, when)}</pre><p>Cashier signature: ______________</p><p>Manager signature: ______________</p></>}
      </div></div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Close this shift?</AlertDialogTitle>
            <AlertDialogDescription>{summary && difference !== undefined ? `Expected ${fmt(summary.expectedCash)}, counted ${fmt(summary.expectedCash + difference)} — ${differenceLabel(difference)}${difference ? ` ${fmt(Math.abs(difference))}` : ""}. The report is saved and cannot be edited afterwards.` : ""}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Go back</AlertDialogCancel><AlertDialogAction onClick={close}>Confirm close</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
