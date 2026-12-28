import { ShareActions } from "@/components/sharing/ShareActions";
import { receivableShareText } from "@/lib/documentSharing";
import { getStoreBrand } from "@/lib/storeBrand";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { format, isToday } from "date-fns";
import { BookOpen, Download, Printer, Search, Wallet, MessageCircle } from "lucide-react";
import { useReactToPrint } from "react-to-print";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { PaymentMethodSelect } from "@/components/sales/PaymentMethodSelect";
import { orderStorage, settingsStorage } from "@/lib/storage";
import { receivableStorage } from "@/lib/receivableStorage";
import { buildLedger, customerKey, orderDue, paymentMethodLabel, summarizeReceivables, type CustomerReceivable, type ReceivablePayment } from "@/lib/receivables";
import { realtimeSyncManager } from "@/lib/realtimeSync";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { logAuditEvent } from "@/lib/auditLog";

function downloadCsv(rows: Record<string, unknown>[], filename: string) {
  if (!rows.length) return;
  const keys = Object.keys(rows[0]);
  const cell = (v: unknown) => { let s = String(v ?? ""); if (/^[=+@-]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const blob = new Blob(['\uFEFF' + [keys.map(cell).join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}

export default function ReceivableAmount() {
  const [params, setParams] = useSearchParams();
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<CustomerReceivable | null>(null);
  const [collect, setCollect] = useState<CustomerReceivable | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [voucher, setVoucher] = useState<{ payment: ReceivablePayment; previous: number; remaining: number } | null>(null);
  const [paper, setPaper] = useState('80mm');
  const voucherRef = useRef<HTMLDivElement>(null);
  const ledgerRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth(); const { toast } = useToast();
  const settings = settingsStorage.get();
  const money = (n: number) => `${settings.currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const dateText = (date: string) => format(new Date(date), 'dd/MM/yyyy HH:mm');
  const refresh = () => setVersion(v => v + 1);
  useEffect(() => {
    const off = realtimeSyncManager.onSync(refresh);
    window.addEventListener('storage', refresh); window.addEventListener('receivables-changed', refresh);
    return () => { off(); window.removeEventListener('storage', refresh); window.removeEventListener('receivables-changed', refresh); };
  }, []);
  const orders = useMemo(() => receivableStorage.getOrders(), [version]);
  const payments = useMemo(() => receivableStorage.getAll(), [version]);
  const rows = useMemo(() => summarizeReceivables(orders), [orders]);
  const query = params.get('search') ?? ''; const filter = params.get('filter') ?? 'balance';
  const filtered = rows.filter(r => `${r.name} ${r.phone ?? ''}`.toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || (filter === 'balance' ? r.due > 0 : r.due === 0)));
  useEffect(() => {
    const key = params.get('customer');
    if (key) { const row = rows.find(r => r.key === key); if (row && row.due > 0) openCollect(row); const next = new URLSearchParams(params); next.delete('customer'); setParams(next, { replace: true }); }
  }, [params, rows]);
  const totalDue = rows.reduce((s, r) => s + r.due, 0);
  const today = payments.filter(p => isToday(new Date(p.receivedAt)));
  const collectedToday = today.reduce((s, p) => s + p.amount, 0);
  const cashToday = today.filter(p => p.method === 'cash').reduce((s, p) => s + p.amount, 0);
  const ledger = selected ? buildLedger(orders, payments, selected.key) : [];
  const freshSelected = selected ? rows.find(r => r.key === selected.key) ?? selected : null;
  const printVoucher = useReactToPrint({ contentRef: voucherRef, documentTitle: 'MJ-Traders-Payment-Voucher', pageStyle: `@page { size: ${paper} auto; margin: 0; } @media print { body { margin: 0; } .payment-voucher { width: ${paper}; max-width: ${paper}; } }` });
  const printLedger = useReactToPrint({ contentRef: ledgerRef, documentTitle: `MJ-Traders-Statement-${selected?.name ?? ''}`, pageStyle: '@page { size: A4; margin: 10mm; }' });
  const changeParam = (name: string, value: string) => { const next = new URLSearchParams(params); next.set(name, value); setParams(next, { replace: true }); };
  const openCollect = (row: CustomerReceivable) => { setCollect(row); setAmount(row.due.toFixed(2)); setMethod('cash'); setReference(''); setNote(''); setError(''); };
  const brand = getStoreBrand().name;
  const ledgerText = selected ? `${brand}\nStatement for ${selected.name}\n${ledger.map(l => `${dateText(l.date)} · ${l.ref} · ${l.debit ? 'Bill ' + money(l.debit) : 'Received ' + money(l.credit)} · Balance ${money(l.balance)}`).join('\n')}\nCurrent Receivable Amount: ${money(freshSelected?.due ?? 0)}` : '';
  const paymentText = (p: ReceivablePayment, remaining: number) => `${brand}\nPayment received: ${p.customerName}\nDate: ${dateText(p.receivedAt)}\nVoucher: ${p.id.slice(0,8)}\nReceived: ${money(p.amount)} via ${paymentMethodLabel(p.method)}\nReference: ${p.reference || '—'}\nBills: ${p.allocations.map(a => `${a.orderNumber}: ${money(a.amount)}`).join(', ')}\n${money(remaining)} current Receivable Amount\nThank you!`;
  const receive = () => {
    if (!collect || saving) return;
    setSaving(true); setError('');
    try {
      const fresh = summarizeReceivables(receivableStorage.getOrders()).find(r => r.key === collect.key);
      if (!fresh) throw new Error('Customer bills could not be found.');
      if (method === 'other' && !note.trim()) throw new Error('Name the payment method in the Note field.');
      const payment = receivableStorage.receive({ customerKey: fresh.key, customerName: fresh.name, amount: Number(amount), method, reference: reference.trim() || undefined,
        note: note.trim() || undefined, receivedAt: new Date().toISOString(), receivedBy: user?.id });
      void logAuditEvent('payment_received', { payment_id: payment.id, amount: payment.amount, payment_method: method, customer_name: fresh.name, allocations: payment.allocations, reference: payment.reference });
      realtimeSyncManager.syncOrders(); realtimeSyncManager.syncReceivablePayments();
      setVoucher({ payment, previous: fresh.due, remaining: Math.round((fresh.due - payment.amount) * 100) / 100 });
      setCollect(null); refresh(); toast({ title: 'Payment received', description: `${money(payment.amount)} · ${paymentMethodLabel(method)}` });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save payment.'); }
    finally { setSaving(false); }
  };
  return <div className="min-w-0 space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="flex items-center gap-2 text-2xl font-bold"><Wallet className="h-7 w-7 text-primary" />Receivable Amount</h1>
      <Button variant="outline" className="gap-2" disabled={!filtered.length} onClick={() => downloadCsv(filtered.map(r => ({ Customer: r.name, Phone: r.phone, Billed: r.billed, Received: r.received, 'Receivable Amount': r.due, 'Open Bills': r.openBills })), `receivables-${format(new Date(), 'yyyyMMdd-HHmmss')}.csv`)}><Download className="h-4 w-4" />Export CSV</Button></div>
    <div className="grid gap-4 border-y border-border py-5 sm:grid-cols-2 lg:grid-cols-4">
      {[['Total Receivable Amount', money(totalDue)], ['Customers with Balance', String(rows.filter(r => r.due > 0).length)], ['Collected Today', money(collectedToday)], ['Cash / Digital Today', `${money(cashToday)} / ${money(collectedToday - cashToday)}`]].map(([label, val]) => <div key={label}><div className="text-sm text-muted-foreground">{label}</div><div className="mt-1 break-words text-xl font-bold tabular-nums">{val}</div></div>)}
    </div>
    <Tabs defaultValue="customers"><TabsList><TabsTrigger value="customers">Customer Balances</TabsTrigger><TabsTrigger value="collections">Collection History</TabsTrigger></TabsList>
      <TabsContent value="customers" className="space-y-4">
        <div className="flex flex-wrap gap-3"><div className="relative min-w-48 flex-1"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" aria-label="Search receivables" value={query} onChange={e => changeParam('search', e.target.value)} placeholder="Search customer or phone" /></div>
          {['balance', 'all', 'cleared'].map(f => <Button key={f} variant={filter === f ? 'default' : 'outline'} onClick={() => changeParam('filter', f)}>{f === 'balance' ? 'Has Balance' : f === 'all' ? 'All Customers' : 'Cleared'}</Button>)}</div>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="border-b bg-muted/40"><tr>{['Customer', 'Phone', 'Total Billed', 'Total Received', 'Receivable Amount', 'Actions'].map(h => <th key={h} className="p-3 text-left">{h}</th>)}</tr></thead>
          <tbody>{filtered.map(r => <tr key={r.key} className="border-b"><td className="p-3 font-medium">{r.name}<div className="text-xs text-muted-foreground">{r.openBills} open bills</div></td><td className="p-3">{r.phone || '—'}</td><td className="p-3 tabular-nums">{money(r.billed)}</td><td className="p-3 tabular-nums">{money(r.received)}</td><td className="p-3 font-bold text-primary tabular-nums">{money(r.due)}</td><td className="p-3"><div className="flex flex-wrap gap-2"><ShareActions title={`balance ${r.name}`} text={receivableShareText(r, brand, settings.currency)} phone={r.phone} currency={settings.currency}/><Button size="sm" variant="outline" onClick={() => setSelected(r)}><BookOpen className="mr-1 h-4 w-4" />Ledger</Button><Button size="sm" disabled={r.due <= 0} onClick={() => openCollect(r)}>Receive Payment</Button></div></td></tr>)}</tbody></table>
          {!filtered.length && <p className="py-12 text-center text-muted-foreground">No customer balances match your filters.</p>}</div>
      </TabsContent>
      <TabsContent value="collections"><div className="flex justify-end py-3"><Button variant="outline" disabled={!payments.length} onClick={() => downloadCsv(payments.map(p => ({ Date: p.receivedAt, Customer: p.customerName, Amount: p.amount, Method: paymentMethodLabel(p.method), Reference: p.reference, Bills: p.allocations.map(a => a.orderNumber).join(', '), Note: p.note })), `collections-${format(new Date(), 'yyyyMMdd-HHmmss')}.csv`)}><Download className="mr-2 h-4 w-4" />Export Collections</Button></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-sm"><thead className="border-b bg-muted/40"><tr>{['Date', 'Customer', 'Amount', 'Method', 'Reference', 'Bills', 'Actions'].map(h => <th key={h} className="p-3 text-left">{h}</th>)}</tr></thead><tbody>{[...payments].sort((a,b) => b.receivedAt.localeCompare(a.receivedAt)).map(p => <tr key={p.id} className="border-b"><td className="p-3">{dateText(p.receivedAt)}</td><td className="p-3">{p.customerName}</td><td className="p-3 font-semibold">{money(p.amount)}</td><td className="p-3">{paymentMethodLabel(p.method)}</td><td className="p-3">{p.reference || '—'}</td><td className="p-3">{p.allocations.map(a => a.orderNumber).join(', ')}</td><td className="p-3"><ShareActions title={`payment ${p.id.slice(0,8)}`} text={paymentText(p, rows.find(r => r.key === p.customerKey)?.due ?? 0)} phone={rows.find(r => r.key === p.customerKey)?.phone} currency={settings.currency}/></td></tr>)}</tbody></table>{!payments.length && <p className="py-12 text-center text-muted-foreground">No collections recorded yet.</p>}</div>
      </TabsContent>
    </Tabs>
    <Dialog open={!!collect} onOpenChange={o => { if (!o && !saving) setCollect(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Receive Payment</DialogTitle><DialogDescription>{collect?.name} · Receivable Amount {money(collect?.due ?? 0)}</DialogDescription></DialogHeader>
      <div className="space-y-4"><div><Label htmlFor="collect-amount">Amount Received</Label><Input id="collect-amount" type="number" min="0.01" step="0.01" value={amount} onChange={e => setAmount(e.target.value)} /></div><div><Label htmlFor="collect-method">Payment method</Label><PaymentMethodSelect id="collect-method" value={method} onChange={setMethod} /></div><div><Label htmlFor="collect-ref">Reference / TID (optional)</Label><Input id="collect-ref" value={reference} onChange={e => setReference(e.target.value)} /></div><div><Label htmlFor="collect-note">Note</Label><Textarea id="collect-note" value={note} onChange={e => setNote(e.target.value)} /></div>
        <div className="flex justify-between border-t pt-3 font-semibold"><span>Remaining Receivable Amount</span><span>{money(Math.max(0, (collect?.due ?? 0) - (Number(amount) || 0)))}</span></div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button className="w-full" disabled={saving} onClick={receive}>{saving ? 'Saving…' : 'Confirm Payment Received'}</Button></div></DialogContent></Dialog>
    <Dialog open={!!selected} onOpenChange={o => { if (!o) setSelected(null); }}><DialogContent className="max-h-[90dvh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Customer Ledger</DialogTitle><DialogDescription>{selected?.name}</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={printLedger}><Printer className="mr-2 h-4 w-4" />Print Statement</Button><ShareActions title={`statement ${selected?.name ?? ""}`} text={ledgerText} phone={selected?.phone} currency={settings.currency}/><Button variant="outline" onClick={() => downloadCsv(ledger.map(l => ({ Date: l.date, Reference: l.ref, Detail: l.detail, Debit: l.debit, Credit: l.credit, Balance: l.balance })), `ledger-${format(new Date(), 'yyyyMMdd-HHmmss')}.csv`)}><Download className="mr-2 h-4 w-4" />CSV</Button>{freshSelected && freshSelected.due > 0 && <Button onClick={() => { setSelected(null); openCollect(freshSelected); }}>Receive Payment</Button>}</div>
      <div ref={ledgerRef} className="overflow-x-auto"><h2 className="text-lg font-bold">{settings.businessName || 'MJ Traders'}</h2><p>{selected?.name} · {selected?.phone}</p><table className="mt-3 w-full min-w-[640px] text-sm"><thead><tr>{['Date', 'Bill / Reference', 'Detail', 'Billed', 'Received', 'Balance'].map(h => <th key={h} className="border-b p-2 text-left">{h}</th>)}</tr></thead><tbody>{ledger.map((l, i) => <tr key={i}><td className="border-b p-2">{dateText(l.date)}</td><td className="border-b p-2">{l.ref}</td><td className="border-b p-2">{l.detail}</td><td className="border-b p-2">{l.debit ? money(l.debit) : '—'}</td><td className="border-b p-2">{l.credit ? money(l.credit) : '—'}</td><td className="border-b p-2 font-semibold">{money(l.balance)}</td></tr>)}</tbody></table><p className="mt-4 font-bold">Receivable Amount: {money(freshSelected?.due ?? 0)}</p></div>
    </DialogContent></Dialog>
    <Dialog open={!!voucher} onOpenChange={o => { if (!o) setVoucher(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Payment Voucher</DialogTitle><DialogDescription>Payment saved. Print or share a confirmation.</DialogDescription></DialogHeader>
      <div className="flex flex-wrap gap-2"><Select value={paper} onValueChange={setPaper}><SelectTrigger className="w-36" aria-label="Voucher paper width"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="58mm">58 mm</SelectItem><SelectItem value="80mm">80 mm</SelectItem></SelectContent></Select><Button onClick={printVoucher}><Printer className="mr-2 h-4 w-4" />Print</Button>{voucher && <ShareActions title={`payment ${voucher.payment.id.slice(0,8)}`} text={paymentText(voucher.payment, rows.find(r => r.key === voucher.payment.customerKey)?.due ?? voucher.remaining)} phone={rows.find(r => r.key === voucher.payment.customerKey)?.phone} currency={settings.currency}/>}</div>
      {voucher && <div ref={voucherRef} className="payment-voucher mx-auto w-full max-w-[80mm] p-3 text-xs leading-tight"><h2 className="text-center text-lg font-extrabold">{settings.businessName || 'MJ Traders'}</h2><p className="text-center italic">Quality Products, Better Life</p><h3 className="my-2 border-y py-1 text-center font-bold">PAYMENT RECEIVED</h3><p>{dateText(voucher.payment.receivedAt)}</p><p>{voucher.payment.customerName}</p><p className="break-all">Voucher: {voucher.payment.id.slice(0,8)}</p><div className="my-2 space-y-1"><p>Previous Receivable: {money(voucher.previous)}</p><p className="font-bold">Received: {money(voucher.payment.amount)}</p><p>Method: {paymentMethodLabel(voucher.payment.method)}</p>{voucher.payment.reference && <p>Reference: {voucher.payment.reference}</p>}<p className="border-y py-1 font-extrabold">Remaining Receivable Amount: {money(voucher.remaining)}</p></div>{voucher.payment.allocations.map(a => <p key={a.orderId}>{a.orderNumber}: {money(a.amount)}</p>)}<p className="mt-2 text-center font-bold">Thank You for Shopping with Us!</p><p className="text-center">Powered by Pioneer Digital Solutions</p></div>}
    </DialogContent></Dialog>
  </div>;
}
