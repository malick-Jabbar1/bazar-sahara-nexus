import type { Order } from '@/types';
import { orderDue, orderPaid, paymentMethodLabel } from './receivables';

export function saleShareText(order: Order, storeName: string, currency: string): string {
  const money = (n: number) => `${currency} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const date = new Date(order.createdAt);
  return [storeName, `Bill: ${order.orderNumber}`, `Date: ${Number.isNaN(date.getTime()) ? order.createdAt : date.toLocaleDateString('en-GB')}`, `Customer: ${order.customerName || 'Walk-in'}`, '',
    ...order.items.map(i => `${i.productName} — ${i.quantity} ${i.unit || ''} × ${money(i.price)} = ${money(i.total)}`), '',
    `Subtotal: ${money(order.subtotal)}`, `Discount: ${money(order.discount)}`, `Tax: ${money(order.tax)}`, `Total: ${money(order.total)}`,
    `Amount received: ${money(orderPaid(order))}`, `Receivable Amount: ${money(orderDue(order))}`, `Payment: ${paymentMethodLabel(order.paymentChannel ?? order.paymentMethod)}`, `Bill status: ${order.status} / ${order.paymentStatus}`].join('\n');
}
export function whatsappSaleLink(text: string, phone = '', currency = 'PKR'): string {
  let digits = phone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (currency === 'PKR' && digits.startsWith('0')) digits = '92' + digits.slice(1);
  const recipient = /^\d{8,15}$/.test(digits) ? digits : '';
  return `https://wa.me/${recipient}?text=${encodeURIComponent(text)}`;
}
export function telegramSaleLink(text: string): string {
  // No portal URL: other phones do not have this store's local records.
  return `https://t.me/share/url?url=&text=${encodeURIComponent(text)}`;
}
