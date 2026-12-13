import type { Order } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { orderDue } from '@/lib/receivables';
export function ReportOrderTable({ orders, currency }: { orders: Order[]; currency: string }) {
  const money = (n: number) => `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return <div className="space-y-2"><h3 className="font-semibold">Order History · {orders.length} orders</h3><Table><TableHeader><TableRow>{['Invoice', 'Date', 'Customer', 'Items Purchased', 'Payment', 'Total', 'Current Due'].map(h => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader><TableBody>{orders.map(o => <TableRow key={o.id}><TableCell>{o.orderNumber}</TableCell><TableCell>{o.createdAt.slice(0,10).split('-').reverse().join('/')}</TableCell><TableCell>{o.customerName || 'Walk-in'}</TableCell><TableCell>{o.items.map(i => `${i.productName} × ${i.quantity}${i.unit ? ` ${i.unit}` : ''}`).join(', ')}</TableCell><TableCell>{o.paymentChannel || o.paymentMethod}</TableCell><TableCell>{money(o.total)}</TableCell><TableCell>{money(orderDue(o))}</TableCell></TableRow>)}</TableBody></Table>{!orders.length && <p className="text-muted-foreground">No orders match these filters.</p>}</div>;
}
