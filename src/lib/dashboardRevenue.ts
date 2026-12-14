import { format, startOfMonth, startOfYear, subDays } from 'date-fns';
import type { Order } from '@/types';
import { inReportDates } from './reportFilters';
export type DashboardPeriod = 'today' | 'yesterday' | 'month' | 'year' | 'custom' | 'all';
export const dashboardPeriodLabels: Record<DashboardPeriod, string> = {
  today: "Today's Revenue", yesterday: "Yesterday's Revenue", month: 'Monthly Revenue',
  year: "This Year's Revenue", custom: 'Custom Period Revenue', all: 'All-Time Revenue',
};
export function dashboardRevenue(orders: Order[], period: DashboardPeriod, from = '', to = '', now = new Date()) {
  let start = from, end = to;
  if (period !== 'custom') {
    end = format(now, 'yyyy-MM-dd');
    start = period === 'today' ? end : period === 'yesterday' ? format(subDays(now, 1), 'yyyy-MM-dd')
      : period === 'month' ? format(startOfMonth(now), 'yyyy-MM-dd')
      : period === 'year' ? format(startOfYear(now), 'yyyy-MM-dd') : '';
    if (period === 'yesterday') end = start;
    if (period === 'all') end = '';
  }
  const selected = orders.filter(order => {
    const date = new Date(order.createdAt);
    if (Number.isNaN(date.getTime()) || order.status === 'cancelled') return false;
    // Presets follow local calendar days; explicit dates mirror Advanced Reports.
    return inReportDates(period === 'custom' ? order.createdAt : format(date, 'yyyy-MM-dd'), start, end);
  });
  return { revenue: selected.reduce((sum, order) => sum + order.total, 0), count: selected.length };
}
