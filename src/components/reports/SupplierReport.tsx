import { Link } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useReportData } from '@/hooks/useReportData';
import { supplierReportRows, partyMatches, inReportDates } from '@/lib/reportFilters';
import { exportToCSV } from '@/lib/export';
import { PartyFilter, ReportDates, useReportParams } from './ReportFilters';
export function SupplierReport() {
  const q = useReportData(); const { params, set } = useReportParams();
  if (q.isPending) return <p role="status">Loading supplier reports…</p>;
  if (q.isError) return <p role="alert">Could not read report records: {q.error.message}</p>;
  const data = q.data; const selected = params.get('supplier') || 'all'; const from = params.get('from') || ''; const to = params.get('to') || ''; const search = params.get('supplier-search') || '';
  const rows = supplierReportRows(data.suppliers, data.entries, from, to).filter(s => (selected === 'all' || s.id === selected) && (selected !== 'all' || partyMatches(s, search)));
  const currencies = [...new Set(rows.map(s => s.currency))];
  const money = (n: number, c: string) => `${c} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const chosen = rows.find(s => s.id === selected);
  const purchases = data.purchases.filter(p => p.supplierId === selected && inReportDates(p.createdAt, from, to));
  return <section className="space-y-5 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl font-bold">Supplier Reports</h2><Button variant="outline" disabled={!rows.length} onClick={() => exportToCSV(rows.map(s => ({ supplier: s.name, phone: s.phone, currency: s.currency, openingBalance: s.openingBalance, billed: s.billed, openingDebtAdded: s.openingAdded, paid: s.paid, credits: s.credits, closingPayable: s.balance, overdue: s.overdue })), 'supplier_report')}>Export Supplier Summary</Button></div>
    <PartyFilter kind="Supplier" parties={supplierReportRows(data.suppliers, data.entries)} /><ReportDates />
    <p className="text-sm text-muted-foreground">Bills, payments and credits are period movements, net of reversals. Remaining payable includes earlier history through the To date (or all history). Supplier payments are not sales expenses or new revenue.</p>
    {!rows.length && <p role="status">No suppliers match these filters.</p>}
    {currencies.map(currency => { const group = rows.filter(s => s.currency === currency); const sum = (field: 'billed' | 'paid' | 'balance' | 'overdue') => group.reduce((n,s) => n + s[field],0); return <div key={currency} className="space-y-4"><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{[['Total Billed', money(sum('billed'), currency)], ['Total Paid', money(sum('paid'), currency)], ['Remaining Payable', money(sum('balance'), currency)], ['Overdue Payable', money(sum('overdue'), currency)], ['Active Suppliers', String(group.filter(s => s.isActive).length)]].map(([label, value]) => <Card key={label}><CardContent className="p-4"><p className="text-sm text-muted-foreground">{label} · {currency}</p><p className="text-xl font-bold break-words">{value}</p></CardContent></Card>)}</div>
      <Card><CardHeader><CardTitle>Top suppliers by billed purchases · {currency}</CardTitle></CardHeader><CardContent>{group.some(s => s.billed > 0) ? <div className="h-64 min-w-0"><ResponsiveContainer width="100%" height="100%"><BarChart data={[...group].filter(s => s.billed > 0).sort((a,b) => b.billed-a.billed).slice(0,10)}><XAxis dataKey="name" /><YAxis /><Tooltip formatter={v => money(Number(v), currency)} contentStyle={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))' }} /><Bar dataKey="billed" name="Billed purchases" fill="hsl(var(--primary))" /></BarChart></ResponsiveContainer></div> : <p className="text-muted-foreground">No billed purchases in this period.</p>}</CardContent></Card>
    </div>; })}
    <Table><TableHeader><TableRow>{['Supplier', 'Currency', 'Opening Balance', 'Billed', 'Paid', 'Credits', 'Remaining Payable', 'Overdue', 'Details'].map(t => <TableHead key={t}>{t}</TableHead>)}</TableRow></TableHeader><TableBody>{rows.map(s => <TableRow key={s.id}><TableCell>{s.name}<p className="text-xs text-muted-foreground">{s.phone}{!s.isActive && ' · Inactive'}</p></TableCell><TableCell>{s.currency}</TableCell>{[s.openingBalance,s.billed,s.paid,s.credits,s.balance,s.overdue].map((n,i) => <TableCell key={i}>{money(n,s.currency)}</TableCell>)}<TableCell><Button size="sm" variant="outline" onClick={() => set('supplier', s.id)}>View {s.name}</Button></TableCell></TableRow>)}</TableBody></Table>
    {chosen && <>
      <div className="flex flex-wrap gap-3 items-center"><h3 className="text-xl font-semibold">{chosen.name} · Payment & Bill History</h3><Button asChild variant="outline"><Link to={`/supplier-payable?supplier=${encodeURIComponent(chosen.id)}`}>Open Supplier Ledger</Link></Button><Button variant="outline" disabled={!chosen.period.length} onClick={() => exportToCSV(chosen.account.ledger.filter(e => inReportDates(e.date,from,to)).map(e => ({ date: e.date, reference: e.reference, type: e.type, amount: e.amount, currency: e.currency, method: e.method || '', balance: e.balance, reversed: e.reversed ? 'Yes' : 'No' })), 'supplier_history')}>Export Supplier History</Button></div>
      <Table><TableHeader><TableRow>{['Date', 'Reference', 'Type', 'Method', 'Amount', 'Running Balance'].map(t => <TableHead key={t}>{t}</TableHead>)}</TableRow></TableHeader><TableBody>{chosen.account.ledger.filter(e => inReportDates(e.date,from,to)).map(e => <TableRow key={e.id}><TableCell>{e.date.split('-').reverse().join('/')}</TableCell><TableCell>{e.reference}{e.reversed && ' · Reversed'}</TableCell><TableCell>{e.type}</TableCell><TableCell>{e.method || '—'}</TableCell><TableCell>{money(e.amount,e.currency)}</TableCell><TableCell>{money(e.balance,e.currency)}</TableCell></TableRow>)}</TableBody></Table>{!chosen.period.length && <p>No ledger entries in this period.</p>}
      <h3 className="font-semibold">Purchase Orders</h3><p className="text-sm text-muted-foreground">Purchase orders are shown separately; only recorded supplier bills affect payable totals. Older received purchases without a ledger bill are not assumed unpaid.</p>
      <Table><TableHeader><TableRow>{['Order', 'Date', 'Items / Quantities', 'Status', 'Total'].map(t => <TableHead key={t}>{t}</TableHead>)}</TableRow></TableHeader><TableBody>{purchases.map(p => <TableRow key={p.id}><TableCell>{p.poNumber}</TableCell><TableCell>{p.createdAt.slice(0,10)}</TableCell><TableCell>{p.items.map(i => `${i.productName} × ${i.quantity}`).join(', ')}</TableCell><TableCell>{p.status}</TableCell><TableCell>{money(p.total,chosen.currency)}</TableCell></TableRow>)}</TableBody></Table>{!purchases.length && <p>No purchase orders in this period.</p>}
    </>}
  </section>;
}
