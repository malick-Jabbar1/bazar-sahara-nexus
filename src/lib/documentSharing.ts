import type { Product, PurchaseOrder, Supplier } from '@/types';
import type { CustomerReceivable } from './receivables';
const money = (n: number, c: string) => `${c} ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function receivableShareText(r: CustomerReceivable, brand: string, currency: string): string {
  return `${brand}\nCustomer: ${r.name}\nTotal billed: ${money(r.billed, currency)}\nTotal received: ${money(r.received, currency)}\nReceivable Amount: ${money(r.due, currency)}\nOpen bills: ${r.openBills}`;
}
export function supplierShareText(s: Supplier, balance: number | undefined, brand: string): string {
  return [brand, `Supplier: ${s.name}`, s.phone ? `Phone: ${s.phone}` : '', s.email ? `Email: ${s.email}` : '', balance === undefined ? 'Payable balance: unavailable' : `Current payable balance: ${money(balance, s.currency)}`].filter(Boolean).join('\n');
}
export function purchaseShareText(po: PurchaseOrder, brand: string, currency: string, products: Product[]): string {
  return [brand, `Purchase order: ${po.poNumber}`, `Supplier: ${po.supplierName}`, `Status: ${po.status}`, `Date: ${po.createdAt.slice(0,10).split('-').reverse().join('/')}`, ...po.items.map(i => `${i.productName} — ${i.quantity} ${products.find(p => p.id === i.productId)?.unit ?? '(unit not recorded)'} × ${money(i.cost, currency)} = ${money(i.total, currency)}`), `Subtotal: ${money(po.subtotal, currency)}`, `Tax: ${money(po.tax, currency)}`, `Total: ${money(po.total, currency)}`, po.notes ?? '', 'Sharing does not mark this order as sent, received or paid.'].filter(Boolean).join('\n');
}
