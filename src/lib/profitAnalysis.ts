import { format, startOfDay, startOfMonth, subDays } from 'date-fns';
import type { Order, Product, Return } from '@/types';

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;
export function purchaseTotals(subtotal: number, taxRate = 0) {
  if (!Number.isFinite(taxRate) || taxRate < 0) throw new Error('Tax rate must be zero or greater');
  if (!Number.isFinite(subtotal) || subtotal < 0) throw new Error('Invalid subtotal');
  const tax = roundMoney(subtotal * taxRate / 100);
  return { subtotal: roundMoney(subtotal), tax, total: roundMoney(subtotal + tax) };
}
export function productMargin(price: number, cost: number) {
  const profit = roundMoney(price - cost);
  return { profit, margin: price > 0 ? profit / price * 100 : null };
}
export function catalogProfit(products: Product[]) {
  const cost = roundMoney(products.reduce((sum, p) => sum + p.cost * p.stock, 0));
  const retail = roundMoney(products.reduce((sum, p) => sum + p.price * p.stock, 0));
  return { cost, retail, ...productMargin(retail, cost) };
}
export type ProfitPeriod = 'today' | '7d' | '30d' | 'month' | 'all';
export function inProfitPeriod(date: string, period: ProfitPeriod, now = new Date()) {
  const time = new Date(date).getTime();
  const start = period === 'today' ? startOfDay(now) : period === 'month' ? startOfMonth(now)
    : period === '7d' ? startOfDay(subDays(now, 6)) : period === '30d' ? startOfDay(subDays(now, 29)) : null;
  return Number.isFinite(time) && time <= now.getTime() && (!start || time >= start.getTime());
}

// Missing historical costs are never silently treated as zero or replaced by today's prices.
export function salesProfit(orders: Order[], returns: Return[], period: ProfitPeriod, now = new Date()) {
  let revenue = 0, cogs = 0, unknownLines = 0, knownRevenue = 0;
  const daily = new Map<string, { date: string; revenue: number; cogs: number; unknown: boolean }>();
  const products = new Map<string, { id: string; name: string; revenue: number; cogs: number; unknown: boolean }>();
  const eligible = orders.filter(o => ['confirmed', 'processing', 'shipped', 'delivered'].includes(o.status));
  const record = (order: Order, index: number, quantity: number, date: string) => {
    const item = order.items[index];
    if (!item || quantity === 0) return;
    const base = order.items.reduce((sum, line) => sum + line.total, 0);
    const discountFactor = base > 0 ? Math.max(0, 1 - order.discount / base) : 0;
    const net = item.quantity > 0 ? item.total / item.quantity * quantity * discountFactor : 0;
    const known = item.purchasePrice !== undefined && Number.isFinite(item.purchasePrice) && item.purchasePrice >= 0;
    const cost = known ? (item.purchasePrice ?? 0) * quantity : 0;
    revenue += net; cogs += cost;
    if (known) knownRevenue += net; else unknownLines++;
    const key = format(new Date(date), 'yyyy-MM-dd');
    const day = daily.get(key) ?? { date: key, revenue: 0, cogs: 0, unknown: false };
    day.revenue += net; day.cogs += cost; day.unknown ||= !known; daily.set(key, day);
    const product = products.get(item.productId) ?? { id: item.productId, name: item.productName, revenue: 0, cogs: 0, unknown: false };
    product.revenue += net; product.cogs += cost; product.unknown ||= !known; products.set(item.productId, product);
  };
  for (const order of eligible) {
    if (order.paymentStatus !== 'refunded' && inProfitPeriod(order.createdAt, period, now)) {
      order.items.forEach((item, index) => record(order, index, item.quantity, order.createdAt));
    }
    if (order.paymentStatus === 'refunded') continue;
    const returned = new Map<string, number>();
    const approved = returns.filter(r => r.orderId === order.id && r.status === 'approved').sort((a,b) => a.createdAt.localeCompare(b.createdAt));
    for (const ret of approved) for (const line of ret.items) {
      const index = order.items.findIndex(i => i.productId === line.productId);
      const item = order.items[index];
      if (!item) continue;
      const previous = returned.get(line.productId) ?? 0;
      const quantity = Math.max(0, Math.min(line.quantity, item.quantity - previous));
      returned.set(line.productId, previous + quantity);
      if (inProfitPeriod(ret.createdAt, period, now)) record(order, index, -quantity, ret.createdAt);
    }
  }
  return {
    revenue: roundMoney(revenue), cogs: roundMoney(cogs), unknownLines,
    profit: unknownLines ? null : roundMoney(revenue - cogs),
    margin: unknownLines || revenue <= 0 ? null : (revenue - cogs) / revenue * 100,
    knownRevenue: roundMoney(knownRevenue),
    daily: [...daily.values()].sort((a,b) => a.date.localeCompare(b.date)).map(d => ({ ...d, profit: d.unknown ? null : roundMoney(d.revenue - d.cogs) })),
    products: [...products.values()].map(p => ({ ...p, profit: p.unknown ? null : roundMoney(p.revenue - p.cogs) })).sort((a,b) => (b.profit ?? -Infinity) - (a.profit ?? -Infinity)),
  };
}
