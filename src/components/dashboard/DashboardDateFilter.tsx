import { useSearchParams } from 'react-router-dom';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ReportDates } from '@/components/reports/ReportFilters';
import type { DashboardPeriod } from '@/lib/dashboardRevenue';
export function DashboardDateFilter({ period }: { period: DashboardPeriod }) {
  const [, setParams] = useSearchParams();
  return <section aria-label="Revenue date filter" className="glass-panel rounded-xl p-4 space-y-3">
    <label className="block text-sm font-medium" htmlFor="dashboard-period">Revenue period</label>
    <Select value={period} onValueChange={value => setParams(previous => {
      const next = new URLSearchParams(previous);
      next.set('revenue-period', value);
      next.delete('from'); next.delete('to');
      return next;
    }, { replace: true })}>
      <SelectTrigger id="dashboard-period" className="w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="today">Today</SelectItem><SelectItem value="yesterday">Yesterday</SelectItem>
        <SelectItem value="month">This Month</SelectItem><SelectItem value="year">This Year</SelectItem>
        <SelectItem value="custom">Custom Date</SelectItem><SelectItem value="all">All dates</SelectItem>
      </SelectContent>
    </Select>
    {period === 'custom' && <ReportDates onClear={() => setParams(previous => {
      const next = new URLSearchParams(previous); next.set('revenue-period', 'all');
      next.delete('from'); next.delete('to'); return next;
    }, { replace: true })} />}
    <p className="text-xs text-muted-foreground">Revenue and order count follow this period. Customers, products, stock alerts and charts keep their existing scope.</p>
  </section>;
}
