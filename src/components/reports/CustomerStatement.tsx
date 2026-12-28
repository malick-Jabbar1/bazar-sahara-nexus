import { ShareActions } from "@/components/sharing/ShareActions";
import { getStoreBrand } from "@/lib/storeBrand";
import { Link } from 'react-router-dom';
import type { Order } from '@/types';
import type { ReceivablePayment } from '@/lib/receivables';
import { buildLedger, orderDue } from '@/lib/receivables';
import { customerMatches as matches, inReportDates, type ReportParty } from '@/lib/reportFilters';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { exportToCSV } from '@/lib/export';
import { loyaltyStorage } from '@/lib/loyaltyStorage';
import { ReportOrderTable } from './ReportOrderTable';
export function CustomerStatement({ parties, selected, orders, financialOrders, payments, from, to, currency, onSelect }: { parties: ReportParty[]; selected: string; orders: Order[]; financialOrders: Order[]; payments: ReceivablePayment[]; from: string; to: string; currency: string; onSelect: (id: string) => void }) {
  const money = (n: number) => `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const periodOrders = orders.filter(o => matches(o, selected) && inReportDates(o.createdAt, from, to));
  const balance = (id: string) => financialOrders.filter(o => matches(o,id)).reduce((n,o) => n + orderDue(o),0);
  const ledger = selected !== 'all' && selected !== 'walk-in' ? buildLedger(financialOrders, payments, selected) : [];
  const periodLedger = ledger.filter(e => inReportDates(e.date,from,to));
  const opening = from ? (ledger.filter(e => e.date.slice(0,10) < from).slice(-1)[0]?.balance || 0) : 0;
  const closing = (to ? ledger.filter(e => e.date.slice(0,10) <= to) : ledger).slice(-1)[0]?.balance || 0;
  return <div className="space-y-4">
    <Table><TableHeader><TableRow>{['Customer', 'Phone', 'Period Spend', 'Orders', 'Current Receivable Amount', 'Loyalty Points', 'Details'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{parties.map(p => { const sales = periodOrders.filter(o => matches(o,p.id)); return <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell>{p.phone || '—'}</TableCell><TableCell>{money(sales.reduce((n,o) => n+o.total,0))}</TableCell><TableCell>{sales.length}</TableCell><TableCell>{money(balance(p.id))}</TableCell><TableCell>{p.id.startsWith('name:') ? '—' : loyaltyStorage.getCustomerLoyalty(p.id).totalPoints}</TableCell><TableCell><Button variant="outline" size="sm" onClick={() => onSelect(p.id)}>View {p.name}</Button></TableCell></TableRow>; })}</TableBody></Table>
    {!parties.length && selected !== 'walk-in' && <p>No customers match these filters.</p>}
    {selected !== 'all' && <><ReportOrderTable orders={periodOrders} currency={currency} /><Button variant="outline" disabled={!periodOrders.length} onClick={() => exportToCSV(periodOrders.map(o => ({ invoice: o.orderNumber, date: o.createdAt, customer: o.customerName || 'Walk-in', items: o.items.map(i => `${i.productName} × ${i.quantity}`).join('; '), total: o.total, currentDue: orderDue(o), method: o.paymentMethod })), 'customer_orders')}>Export Customer Orders</Button></>}
    {selected !== 'all' && selected !== 'walk-in' && <>
      <h3 className="text-xl font-semibold">Customer Statement</h3><p className="text-sm text-muted-foreground">Includes retained financial records after history deletion. Payments are receipts, not additional sales. Current balances include all dates.</p>
      <p>Opening Balance: {money(opening)} · Closing Balance: {money(closing)} · Current Receivable Amount: {money(balance(selected))}</p>
      <div className="flex flex-wrap gap-3"><ShareActions title={`statement ${parties.find(p => p.id === selected)?.name ?? "customer"}`} phone={parties.find(p => p.id === selected)?.phone} currency={currency} text={[getStoreBrand().name, `Customer: ${parties.find(p => p.id === selected)?.name ?? "Customer"}`, `Period: ${from || "All dates"} to ${to || "today"}`, `Opening balance: ${money(opening)}`, ...periodLedger.map(e => `${e.date.slice(0,10)} · ${e.ref} · ${e.detail} · Billed ${money(e.debit)} · Received ${money(e.credit)} · Balance ${money(e.balance)}`), `Closing balance: ${money(closing)}`, `Current Receivable Amount: ${money(balance(selected))}`].join('\n')}/><Button variant="outline" disabled={!periodLedger.length} onClick={() => exportToCSV([{ date: from || '', kind: 'opening', ref: '', detail: 'Opening balance', debit: 0, credit: 0, balance: opening }, ...periodLedger, { date: to || '', kind: 'closing', ref: '', detail: 'Closing balance', debit: 0, credit: 0, balance: closing }], 'customer_statement')}>Export Customer Statement</Button><Button asChild variant="outline"><Link to="/receivable-amount">Open Receivable Amount</Link></Button></div>
      <Table><TableHeader><TableRow>{['Date', 'Reference', 'Details', 'Billed', 'Received', 'Balance'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{periodLedger.map((e,i) => <TableRow key={`${e.ref}-${i}`}><TableCell>{e.date.slice(0,10).split('-').reverse().join('/')}</TableCell><TableCell>{e.ref}</TableCell><TableCell>{e.detail}</TableCell><TableCell>{money(e.debit)}</TableCell><TableCell>{money(e.credit)}</TableCell><TableCell>{money(e.balance)}</TableCell></TableRow>)}</TableBody></Table>{!periodLedger.length && <p>No statement entries in this period.</p>}
    </>}
  </div>;
}
