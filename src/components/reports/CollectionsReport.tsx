import { useEffect, useState } from 'react';
import { format, isToday, subDays, startOfMonth } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Link } from 'react-router-dom';
import { settingsStorage } from '@/lib/storage';
import { receivableStorage } from '@/lib/receivableStorage';
import { collectionsReport } from '@/lib/receivables';
import { realtimeSyncManager } from '@/lib/realtimeSync';
export function CollectionsReport() {
  const [period, setPeriod] = useState('today'); const [, refresh] = useState(0);
  useEffect(() => { const off = realtimeSyncManager.onSync(() => refresh(v => v+1)); return () => { off(); }; }, []);
  const now = new Date();
  const data = collectionsReport(receivableStorage.getOrders(), receivableStorage.getAll(), date => {
    const d = new Date(date); if (period === 'all') return true; if (period === 'today') return isToday(d);
    const start = period === 'month' ? startOfMonth(now) : subDays(now, period === '7d' ? 7 : 30);
    return d >= start && d <= now;
  });
  const settings = settingsStorage.get();
  const money = (n:number) => `${settings.currency} ${n.toLocaleString('en-US', { minimumFractionDigits:2, maximumFractionDigits:2 })}`;
  const fields: [string, number][] = [['Sales Revenue', data.sales], ['Received at Sale', data.atSaleReceived], ['Later Collections', data.laterCollections], ['Cash Received', data.cashReceived], ['Digital / Bank Received', data.digitalReceived], ['Total Money Received', data.totalReceived], ['Current Receivable on These Sales', data.receivable]];
  return <section className="space-y-5"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-xl font-bold">Sales & Collections</h2><Select value={period} onValueChange={setPeriod}><SelectTrigger className="w-44" aria-label="Collections report period"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="today">Today</SelectItem><SelectItem value="7d">Last 7 Days</SelectItem><SelectItem value="30d">Last 30 Days</SelectItem><SelectItem value="month">This Month</SelectItem><SelectItem value="all">All Time</SelectItem></SelectContent></Select></div><div className="grid gap-5 border-y py-5 sm:grid-cols-2 lg:grid-cols-3">{fields.map(([label, val]) => <div key={label}><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-xl font-bold">{money(val)}</p></div>)}</div><Button asChild variant="outline"><Link to="/receivable-amount">View Customer Balances & Collections</Link></Button></section>;
}
