import type { Order } from '@/types';
import { getStoreBrand } from '@/lib/storeBrand';
import { settingsStorage } from '@/lib/storage';
import { saleShareText } from '@/lib/saleSharing';
import { ShareActions } from '@/components/sharing/ShareActions';
export function SaleShareActions({ order }: { order: Order }) {
  const currency = settingsStorage.get().currency;
  return <ShareActions title={`sale ${order.orderNumber}`} text={saleShareText(order, getStoreBrand().name, currency)} phone={order.customerPhone} currency={currency}/>;
}
