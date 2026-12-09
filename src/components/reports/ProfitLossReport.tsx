import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { orderStorage, returnStorage, settingsStorage } from '@/lib/storage';
import { salesProfit, type ProfitPeriod } from '@/lib/profitAnalysis';
import { ProfitMetrics } from './ProfitMetrics';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export function ProfitLossReport() {
  const [period, setPeriod] = useState<ProfitPeriod>('30d');
  const [records, setRecords] = useState(() => ({ orders: orderStorage.getAll(), returns: returnStorage.getAll() }));
  useEffect(() => {
    const refresh = () => setRecords({ orders: orderStorage.getAll(), returns: returnStorage.getAll() });
    window.addEventListener('storage', refresh);
    const interval = window.setInterval(refresh, 5000);
    return () => { window.removeEventListener('storage', refresh); window.clearInterval(interval); };
  }, []);
  const data = salesProfit(records.orders, records.returns, period);
  const currency = settingsStorage.get().currency;
  const money = (value: number | null) => value === null ? 'Unavailable' : new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return <section className="space-y-6 min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">Profit & Loss</h2>
      <Select value={period} onValueChange={v => setPeriod(v as ProfitPeriod)}><SelectTrigger aria-label="Profit date range" className="w-40"><SelectValue /></SelectTrigger>
        <SelectContent>{[['today', 'Today'], ['7d', '7 Days'], ['30d', '30 Days'], ['month', 'This Month'], ['all', 'All Time']].map(([value,label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
    <p className="text-sm text-muted-foreground">Gross trading profit · Tax excluded · Discounts and approved returns deducted · Credit sales included · Operating expenses excluded</p>
    <ProfitMetrics metrics={[
      { label: 'Net Sales Revenue', value: money(data.revenue) },
      { label: data.unknownLines ? 'Recorded COGS (incomplete)' : 'Cost of Goods Sold', value: money(data.cogs) },
      { label: 'Gross Profit', value: money(data.profit) },
      { label: 'Realized Margin', value: data.margin === null ? '—' : `${data.margin.toFixed(1)}%` },
    ]} />
    {data.unknownLines > 0 && <p role="status" className="border-l-4 border-warning bg-muted p-4 text-sm">Purchase prices are missing for {data.unknownLines} historical sale/return lines. Gross profit is unavailable rather than overstated. New catalog sales retain their purchase price at checkout.</p>}
    <div className="space-y-3"><h3 className="font-semibold">Daily Gross Profit</h3>
      {data.daily.length === 0 ? <p className="py-8 text-muted-foreground">No completed sales in this period.</p> : <div className="h-64 w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%"><LineChart data={data.daily} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={v => format(new Date(v), 'dd/MM')} stroke="hsl(var(--muted-foreground))" />
          <YAxis stroke="hsl(var(--muted-foreground))" width={65} />
          <Tooltip formatter={v => money(Number(v))} contentStyle={{ background: 'hsl(var(--popover))', borderColor: 'hsl(var(--border))', color: 'hsl(var(--popover-foreground))' }} />
          <Line type="monotone" dataKey="profit" name="Gross Profit" stroke="hsl(var(--success))" strokeWidth={2} connectNulls={false} />
        </LineChart></ResponsiveContainer>
      </div>}
    </div>
    <h3 className="font-semibold">Product Profit Breakdown</h3>
    {data.products.length === 0 ? <p className="text-muted-foreground">No sold products.</p> : <Table>
      <TableHeader><TableRow><TableHead>Product</TableHead><TableHead>Net Revenue</TableHead><TableHead>COGS</TableHead><TableHead>Gross Profit</TableHead></TableRow></TableHeader>
      <TableBody>{data.products.map(p => <TableRow key={p.id}><TableCell>{p.name}</TableCell><TableCell>{money(p.revenue)}</TableCell><TableCell>{p.unknown ? 'Incomplete' : money(p.cogs)}</TableCell><TableCell className={p.profit !== null && p.profit < 0 ? 'text-destructive' : ''}>{money(p.profit)}</TableCell></TableRow>)}</TableBody>
    </Table>}
  </section>;
}
