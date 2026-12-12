import type { OrderItem } from '@/types';
import { roundMoney } from './unitConversions';
/** A sale-only override keeps the quantity and does not change catalog prices. */
export function repriceSaleItem(item: OrderItem, price: number): OrderItem {
  if (!Number.isFinite(price) || price <= 0) throw new Error('Enter a rate greater than zero.');
  return { ...item, price, total: roundMoney(item.quantity * price), soldAs: /^Rs /i.test(item.soldAs ?? '') ? undefined : item.soldAs };
}
