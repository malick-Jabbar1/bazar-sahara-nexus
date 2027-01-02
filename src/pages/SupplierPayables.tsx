import { ShareActions } from "@/components/sharing/ShareActions";
import { supplierShareText } from "@/lib/documentSharing";
import { getStoreBrand } from "@/lib/storeBrand";
import { useState, useMemo, useRef, useCallback } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useReactToPrint } from "react-to-print";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { supplierStorage, purchaseOrderStorage, settingsStorage } from "@/lib/storage";
import { supplierPayableStorage } from "@/lib/supplierPayableStorage";
import { supplierAccount, type SupplierEntry, type SupplierEntryType } from "@/lib/supplierPayables";
import { useSupplierLedger } from "@/hooks/useSupplierLedger";
import { useRealtimeSync } from "@/hooks/useRealtimeSync";
import { useAuth } from "@/hooks/useAuth";
import { syncManager } from "@/lib/syncManager";
import { useToast } from "@/hooks/use-toast";
import { PaymentMethodSelect } from "@/components/sales/PaymentMethodSelect";
import { paymentMethodLabel } from "@/lib/receivables";
import { logAuditEvent } from "@/lib/auditLog";

const today = () => new Date().toISOString().slice(0, 10);
const dateText = (date: string) => format(new Date(date), "dd/MM/yyyy");
const money = (n: number, currency: string) => `${currency} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fieldClass = "min-h-10 rounded-md border border-input bg-background px-3 text-sm w-full";

export default function SupplierPayables() {
  const [params, setParams] = useSearchParams();
  const client = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const ledger = useSupplierLedger();
  const suppliersQuery = useQuery({ networkMode: "always", queryKey: ["payable-suppliers"], queryFn: () => supplierStorage.getAll() });
  const purchasesQuery = useQuery({ networkMode: "always", queryKey: ["payable-purchases"], queryFn: () => purchaseOrderStorage.getAll() });
  const refresh = useCallback(() => { void client.invalidateQueries({ queryKey: ["payable-suppliers"] }); void client.invalidateQueries({ queryKey: ["payable-purchases"] }); }, [client]);
  useRealtimeSync("supplierLedger", refresh);
  const entries = ledger.data ?? [], suppliers = suppliersQuery.data ?? [];
  const supplierId = params.get("supplier") ?? "";
  const selected = suppliers.find(s => s.id === supplierId);
  const search = params.get("search") ?? "", status = params.get("status") ?? "all";
  const from = params.get("from") ?? "", to = params.get("to") ?? "";
  const updateParam = (key: string, value: string) => setParams(prev => { const next = new URLSearchParams(prev); if (value) next.set(key, value); else next.delete(key); return next; });
  const accounts = useMemo(() => new Map(suppliers.map(s => [s.id, supplierAccount(entries, s.id)])), [suppliers, entries]);
  const account = supplierAccount(entries, supplierId);
  const filtered = suppliers.filter(s => s.name.toLowerCase().includes(search.toLowerCase()) && (status === "all" || (status === "due" ? accounts.get(s.id)!.balance > 0 : status === "overdue" ? accounts.get(s.id)!.overdue > 0 : accounts.get(s.id)!.balance === 0)));
  const totals = new Map<string, { balance: number; paid: number; overdue: number }>();
  for (const s of suppliers) { const a = accounts.get(s.id)!; const t = totals.get(s.currency) ?? { balance: 0, paid: 0, overdue: 0 }; t.balance += a.balance; t.overdue += a.overdue; t.paid += entries.filter(e => e.supplierId === s.id && e.type === "payment" && e.date.startsWith(today().slice(0, 7)) && !entries.some(r => r.reversesId === e.id)).reduce((n, e) => n + e.amount, 0); totals.set(s.currency, t); }
  const [form, setForm] = useState<{ type: SupplierEntryType; target?: SupplierEntry; poId?: string }>();
  const [amount, setAmount] = useState(""); const [paidNow, setPaidNow] = useState("0");
  const [date, setDate] = useState(today()); const [dueDate, setDueDate] = useState("");
  const [reference, setReference] = useState(""); const [note, setNote] = useState(""); const [method, setMethod] = useState("cash");
  const [error, setError] = useState(""); const [voucher, setVoucher] = useState<SupplierEntry>(); const [paper, setPaper] = useState("80mm");
  const printRef = useRef<HTMLDivElement>(null);
  const settings = settingsStorage.get();
  const print = useReactToPrint({ contentRef: printRef, documentTitle: voucher ? `Supplier-${voucher.reference}` : "Supplier-Ledger", pageStyle: `@page { size: ${paper === "A4" ? "A4" : `${paper} auto`}; margin: 5mm; }` });
  const openForm = (type: SupplierEntryType, target?: SupplierEntry, poId?: string) => {
    const po = purchasesQuery.data?.find(p => p.id === poId);
    setForm({ type, target, poId }); setAmount(target ? String(target.amount) : po ? String(po.total) : ""); setPaidNow("0"); setDate(target ? today() : po ? (po.receivedDate ?? po.createdAt).slice(0, 10) : today()); setDueDate(""); setReference(po?.poNumber ?? (type === "payment" || type === "credit" || type === "reversal" ? `SP-${crypto.randomUUID().slice(0, 8).toUpperCase()}` : "")); setNote(""); setMethod("cash"); setError("");
  };
  const post = useMutation({
    networkMode: "always", // device records: must save with no internet
    mutationFn: async () => {
      if (!selected || !form) throw new Error("Select a supplier.");
      if (!amount.trim()) throw new Error("Enter an amount.");
      if ((form.type === "payment" || form.type === "credit" || form.type === "reversal") && date > today()) throw new Error("Only confirmed entries dated today or earlier can be posted.");
      const now = new Date().toISOString();
      const base = { supplierId: selected.id, supplierName: selected.name, currency: selected.currency, date, createdAt: now, createdBy: user?.id };
      const entry: SupplierEntry = { ...base, id: crypto.randomUUID(), type: form.type, amount: Number(amount), reference, dueDate: dueDate || undefined, note, method: form.type === "payment" ? method : undefined, sourcePoId: form.poId, reversesId: form.target?.id };
      const additions = [entry];
      if (form.type === "invoice" || form.type === "opening") {
        const paid = Number(paidNow);
        if (!paidNow.trim() || !Number.isFinite(paid) || paid < 0 || paid > entry.amount) throw new Error("Paid now must be between zero and the bill amount.");
        if (paid > 0) additions.push({ ...base, id: crypto.randomUUID(), type: "payment", amount: paid, reference: `${reference}-PAY`, method, note: "Paid when recording the bill" });
      }
      supplierPayableStorage.post(additions);
      return additions;
    },
    onSuccess: additions => { setForm(undefined); setVoucher(additions.find(e => e.type === "payment")); void client.invalidateQueries({ queryKey: ["supplier-ledger"] }); setTimeout(() => { syncManager.syncSupplierLedger(); void logAuditEvent("supplier_entry_posted", { source: "supplier_ledger", entries: additions.map(e => ({ id: e.id, type: e.type, amount: e.amount, reference: e.reference })) }); }, 0); toast({ title: "Supplier ledger saved" }); },
    onError: e => setError(e instanceof Error ? e.message : "Could not post this entry."),
  });
  const statementRows = account.ledger.filter(e => (!from || e.date >= from) && (!to || e.date <= to));
  const shareText = selected ? (voucher ? `${getStoreBrand().name}\nSupplier payment: ${selected.name}\n${dateText(voucher.date)} · ${voucher.reference}\nPaid: ${money(voucher.amount, selected.currency)}\nMethod: ${paymentMethodLabel(voucher.method)}\n${entries.some(e => e.reversesId === voucher.id) ? "REVERSED PAYMENT\n" : ""}Current balance: ${money(account.balance, selected.currency)}` : `${getStoreBrand().name}\nSupplier statement: ${selected.name}\nPeriod: ${from || "All dates"} to ${to || "today"}\nAll-time billed: ${money(account.billed, selected.currency)}\nAll-time paid: ${money(account.paid, selected.currency)}\nCredits: ${money(account.credits, selected.currency)}\nCurrent remaining: ${money(account.balance, selected.currency)}\n${statementRows.map(e => `${dateText(e.date)} ${e.reference} ${e.type}${e.reversed ? " (reversed)" : ""} ${money(e.amount, e.currency)} | Balance ${money(e.balance, e.currency)}`).join("\n")}`) : "";
  const exportCsv = () => {
    const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+@-]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
    const rows = [["Date", "Reference", "Type", "Currency", "Amount", "Balance", "Note"], ...statementRows.map(e => [dateText(e.date), e.reference, e.type, e.currency, e.amount, e.balance, e.note])];
    const url = URL.createObjectURL(new Blob(["\uFEFF" + rows.map(r => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8;" })); const a = document.createElement("a"); a.href = url; a.download = "supplier-ledger.csv"; a.click(); URL.revokeObjectURL(url);
  };
  if (ledger.isLoading || suppliersQuery.isLoading) return <p>Loading supplier ledger…</p>;
  if (ledger.error || suppliersQuery.error) return <div role="alert"><p>Could not read the supplier ledger. Your existing records have not been changed.</p><Button onClick={() => { void ledger.refetch(); void suppliersQuery.refetch(); }}>Retry supplier ledger</Button></div>;
  return <div className="space-y-5">
    <div><h1 className="text-3xl font-bold">Supplier Payable</h1><p className="text-muted-foreground">Money owed to suppliers · invoices, payments and remaining balances</p></div>
    <div className="grid gap-3 sm:grid-cols-3">{[...totals].map(([currency, t]) => <Card key={currency} className="p-4 space-y-2"><h2 className="font-semibold">{currency}</h2><p>Total payable: {money(t.balance, currency)}</p><p>Paid this month: {money(t.paid, currency)}</p><p>Overdue: {money(t.overdue, currency)}</p></Card>)}{totals.size === 0 && <p>No suppliers yet. <Link className="underline" to="/suppliers">Add a supplier</Link>.</p>}</div>
    <div className="flex flex-wrap gap-3"><Input aria-label="Search supplier payables" placeholder="Search suppliers…" value={search} onChange={e => updateParam("search", e.target.value)} className="sm:w-64" /><select aria-label="Supplier balance filter" className={`${fieldClass} sm:w-44`} value={status} onChange={e => updateParam("status", e.target.value)}><option value="all">All balances</option><option value="due">Amount due</option><option value="overdue">Overdue</option><option value="settled">Settled</option></select><select aria-label="Select supplier ledger" className={`${fieldClass} sm:w-64`} value={supplierId} onChange={e => { updateParam("supplier", e.target.value); setVoucher(undefined); }}><option value="">Choose supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
    {!selected && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{filtered.map(s => <Card key={s.id} className="p-4 space-y-3"><h2 className="font-semibold">{s.name}</h2><Badge variant={accounts.get(s.id)!.balance > 0 ? "secondary" : "default"}>{money(accounts.get(s.id)!.balance, s.currency)} remaining</Badge><div className="space-y-2"><ShareActions title={`supplier ${s.name}`} text={supplierShareText(s, accounts.get(s.id)!.balance, getStoreBrand().name)} phone={s.phone} currency={s.currency}/><Button variant="outline" onClick={() => updateParam("supplier", s.id)}>Open {s.name} ledger</Button></div></Card>)}{filtered.length === 0 && suppliers.length > 0 && <p>No suppliers match these filters.</p>}</div>}
    {selected && <>
      {account.balance < 0 && <p role="alert" className="text-destructive">Supplier credit exceeds recorded bills, possibly after simultaneous device payments. Review payment evidence and reverse an incorrect entry; no records have been discarded.</p>}
      <Card className="p-4 space-y-4"><h2 className="text-xl font-semibold">{selected.name}</h2><div className="flex flex-wrap gap-4"><span>Billed: {money(account.billed, selected.currency)}</span><span>Paid: {money(account.paid, selected.currency)}</span><span>Credits: {money(account.credits, selected.currency)}</span><strong data-testid="supplier-balance">Remaining: {money(account.balance, selected.currency)}</strong></div><div className="flex flex-wrap gap-2"><Button onClick={() => openForm("invoice")}>Record supplier bill</Button><Button variant="outline" onClick={() => openForm("opening")}>Opening balance</Button><Button disabled={account.balance <= 0} onClick={() => openForm("payment")}>Pay Supplier</Button><Button variant="outline" disabled={account.balance <= 0} onClick={() => openForm("credit")}>Record supplier credit</Button><Button variant="outline" onClick={() => { setVoucher(undefined); }}>Show statement</Button></div><p className="text-xs text-muted-foreground">Bills here record debt only, not stock. Receive a Purchase Order to add stock. Credits require an agreed supplier credit note; adjust returned stock separately. Payments clear oldest bills first.</p></Card>
      {(purchasesQuery.data ?? []).filter(po => po.supplierId === selected.id && po.status === "received" && po.total > 0 && !entries.some(e => e.sourcePoId === po.id)).map(po => <Card className="p-3 flex flex-wrap gap-3 items-center" key={po.id}><p>Older received purchase {po.poNumber}: payment history not recorded.</p><Button variant="outline" onClick={() => openForm("invoice", undefined, po.id)}>Confirm bill {po.poNumber}</Button></Card>)}
      <Card className="p-4 space-y-3"><h3 className="font-semibold">Invoice balances (FIFO)</h3><Table><TableHeader><TableRow>{["Bill", "Date", "Due date", "Total", "Applied", "Remaining", "Status"].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{account.bills.map(b => <TableRow key={b.id}><TableCell>{b.reference}</TableCell><TableCell>{dateText(b.date)}</TableCell><TableCell>{b.dueDate ? dateText(b.dueDate) : "—"}</TableCell><TableCell>{money(b.amount, b.currency)}</TableCell><TableCell>{money(b.applied, b.currency)}</TableCell><TableCell>{money(b.due, b.currency)}</TableCell><TableCell><Badge variant={b.overdue ? "destructive" : b.due === 0 ? "default" : "secondary"}>{b.status}{b.overdue ? " · Overdue" : ""}</Badge></TableCell></TableRow>)}</TableBody></Table>{account.bills.length === 0 && <p>No bills recorded.</p>}</Card>
      <div className="flex flex-wrap gap-3 items-end"><div><Label htmlFor="ledger-from">From</Label><Input id="ledger-from" type="date" value={from} onChange={e => updateParam("from", e.target.value)} /></div><div><Label htmlFor="ledger-to">To</Label><Input id="ledger-to" type="date" value={to} onChange={e => updateParam("to", e.target.value)} /></div><Button variant="outline" onClick={exportCsv}>Export ledger CSV</Button><select aria-label="Statement paper size" className={`${fieldClass} w-32`} value={paper} onChange={e => setPaper(e.target.value)}><option>58mm</option><option>80mm</option><option>A4</option></select><Button variant="outline" onClick={() => print()}>Print {voucher ? "payment voucher" : "statement"}</Button><ShareActions title={voucher ? `supplier payment ${voucher.reference}` : `supplier statement ${selected.name}`} text={shareText} phone={selected.phone} currency={selected.currency}/></div>
      <Card><Table><TableHeader><TableRow>{["Date", "Reference", "Entry", "Billed (+)", "Paid / Credit (−)", "Balance", "Actions"].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{statementRows.map(e => <TableRow key={e.id}><TableCell>{dateText(e.date)}</TableCell><TableCell>{e.reference}<p className="text-xs text-muted-foreground">{e.note}</p></TableCell><TableCell>{e.type}{e.reversed && <Badge variant="secondary">Reversed</Badge>}</TableCell><TableCell>{e.delta > 0 ? money(e.delta, e.currency) : "—"}</TableCell><TableCell>{e.delta < 0 ? money(-e.delta, e.currency) : "—"}</TableCell><TableCell>{money(e.balance, e.currency)}</TableCell><TableCell><div className="flex gap-1">{e.type === "payment" && <Button variant="outline" size="sm" onClick={() => setVoucher(e)}>Voucher</Button>}{e.type !== "reversal" && !e.reversed && <Button variant="ghost" size="sm" onClick={() => openForm("reversal", e)}>Reverse {e.reference}</Button>}</div></TableCell></TableRow>)}</TableBody></Table>{statementRows.length === 0 && <p className="p-4">No ledger entries in this date range.</p>}</Card>
      {voucher && <Card className="p-4"><strong>Payment voucher: {voucher.reference}</strong><p>{money(voucher.amount, voucher.currency)} · {paymentMethodLabel(voucher.method)} · {dateText(voucher.date)}</p><p>Current remaining balance: {money(account.balance, selected.currency)}</p>{entries.some(e => e.reversesId === voucher.id) && <Badge variant="destructive">Reversed payment</Badge>}</Card>}
      <div style={{ display: "none" }}><div ref={printRef} style={{ color: "black", background: "white", fontFamily: "Arial, sans-serif", fontSize: paper === "A4" ? 12 : 10, width: paper === "A4" ? "190mm" : paper === "58mm" ? "48mm" : "70mm", padding: "2mm" }}><h2>{settings.businessName}</h2><p>{settings.businessAddress}</p><h3>{voucher ? "Supplier Payment Voucher" : "Supplier Statement"}</h3><p>{selected.name} · {selected.phone}</p>{voucher ? <><p>{dateText(voucher.date)} · {voucher.reference}</p><p>Paid: {money(voucher.amount, voucher.currency)}</p><p>Method: {paymentMethodLabel(voucher.method)}</p><p>{voucher.note}</p>{entries.some(e => e.reversesId === voucher.id) && <strong>REVERSED</strong>}<p>Supplier signature: __________________</p></> : statementRows.map(e => <div key={e.id} style={{ borderBottom: "1px solid #ccc", padding: "4px 0", breakInside: "avoid" }}><p>{dateText(e.date)} · {e.reference} · {e.type}{e.reversed ? " (reversed)" : ""}</p><p>{money(e.delta, e.currency)} · Balance {money(e.balance, e.currency)}</p></div>)}<p>Current remaining balance: {money(account.balance, selected.currency)}</p><p>Printed: {dateText(today())}</p><p>Powered by Pioneer Digital Solutions</p></div></div>
    </>}
    <Dialog open={!!form} onOpenChange={open => { if (!open && !post.isPending) setForm(undefined); }}><DialogContent className="max-h-[90svh] overflow-y-auto"><DialogHeader><DialogTitle>{form?.type === "payment" ? "Pay Supplier" : form?.type === "reversal" ? "Reverse ledger entry" : form?.type === "opening" ? "Opening balance" : form?.type === "credit" ? "Supplier credit note" : "Record supplier bill"}</DialogTitle><DialogDescription>{selected?.name} · {selected?.currency}. Entries are permanent; corrections use a reversal.</DialogDescription></DialogHeader><form className="space-y-3" onSubmit={e => { e.preventDefault(); if (!post.isPending) post.mutate(); }}><div><Label htmlFor="supplier-amount">Amount</Label><Input id="supplier-amount" type="number" min="0.01" step="0.01" readOnly={form?.type === "reversal" || !!form?.poId} value={amount} onChange={e => setAmount(e.target.value)} required /></div><div><Label htmlFor="supplier-date">Date</Label><Input id="supplier-date" type="date" value={date} onChange={e => setDate(e.target.value)} required /></div><div><Label htmlFor="supplier-reference">Bill / Payment Reference</Label><Input id="supplier-reference" value={reference} onChange={e => setReference(e.target.value)} required /></div>{(form?.type === "invoice" || form?.type === "opening") && <><div><Label htmlFor="supplier-due">Due date (optional)</Label><Input id="supplier-due" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} /></div><div><Label htmlFor="supplier-paid-now">Paid now</Label><Input id="supplier-paid-now" type="number" min="0" step="0.01" value={paidNow} onChange={e => setPaidNow(e.target.value)} /></div></>}{(form?.type === "payment" || Number(paidNow) > 0) && <div><Label>Payment method</Label><PaymentMethodSelect value={method} onChange={setMethod} /><p className="text-xs text-muted-foreground">Record only money already paid. A cheque is recorded after it clears; this does not send a payment.</p></div>}<div><Label htmlFor="supplier-note">{form?.type === "reversal" ? "Reason (required)" : "Notes"}</Label><Textarea id="supplier-note" required={form?.type === "reversal"} value={note} onChange={e => setNote(e.target.value)} /></div>{form?.type === "opening" && <p className="text-xs text-muted-foreground">Enter only debt from before this ledger started. Do not also record those old invoices.</p>}{form?.type === "reversal" && <p>Reverse {form.target?.reference}? The original entry remains visible. This does not refund money or change stock.</p>}{error && <p role="alert" className="text-destructive">{error}</p>}<Button disabled={post.isPending} type="submit">{post.isPending ? "Saving…" : form?.type === "reversal" ? "Confirm reversal" : "Save supplier entry"}</Button></form></DialogContent></Dialog>
  </div>;
}
