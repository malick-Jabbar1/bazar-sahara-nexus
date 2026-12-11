import { settlePayment } from "./receivables";
import type { Order, Product } from '@/types';

export interface ManualSaleLine {
  id: string;
  name: string;
  quantity: number;
  unit: Product['unit'];
  price: number;
  /** Catalog product this line came from, if any. */
  productId?: string;
  /** Fixed line total for "Rs 100 worth" budget lines. */
  lockedTotal?: number;
  soldAs?: string;
  purchasePrice?: number;
  nameTranslations?: Product['translations'];
}

export interface ManualSaleInput {
  lines: ManualSaleLine[];
  date: string;
  customerName: string;
  customerId?: string;
  customerPhone?: string;
  receivedAmount?: number;
  paymentChannel?: string;
  paymentReference?: string;
  paymentMethod: Order['paymentMethod'];
  discount: number;
  taxRate: number;
  notes: string;
}

const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Historical/manual entries are not inventory transactions. */
export function buildManualSale(input: ManualSaleInput, id: string, now = new Date()): Order {
  const date = new Date(input.date);
  if (!Number.isFinite(date.getTime()) || date.getTime() > now.getTime()) {
    throw new Error('Choose a valid sale date that is not in the future.');
  }
  if (!input.lines.length) throw new Error('Add at least one item.');
  const items = input.lines.map(line => {
    if (!line.name.trim() || !Number.isFinite(line.quantity) || line.quantity <= 0 ||
        !Number.isFinite(line.price) || line.price <= 0) {
      throw new Error('Each item needs a name, positive quantity, and positive unit price.');
    }
    return {
      productId: line.productId || `manual-${id}-${line.id}`,
      productName: line.name.trim(),
      unit: line.unit,
      quantity: line.quantity,
      price: line.price,
      total: line.lockedTotal !== undefined && Number.isFinite(line.lockedTotal) && line.lockedTotal > 0
        ? roundMoney(line.lockedTotal) : roundMoney(line.quantity * line.price),
      ...(line.soldAs ? { soldAs: line.soldAs } : {}),
      ...(line.purchasePrice !== undefined ? { purchasePrice: line.purchasePrice } : {}),
      ...(line.nameTranslations ? { nameTranslations: line.nameTranslations } : {}),
    };
  });
  const subtotal = roundMoney(items.reduce((sum, item) => sum + item.total, 0));
  if (!Number.isFinite(subtotal) || !Number.isFinite(input.discount) || input.discount < 0 || input.discount > subtotal) {
    throw new Error('Discount must be between zero and the subtotal.');
  }
  if (!Number.isFinite(input.taxRate) || input.taxRate < 0 || input.taxRate > 100) {
    throw new Error('Tax rate must be between 0 and 100%.');
  }
  const tax = roundMoney((subtotal - input.discount) * input.taxRate / 100);
  const total = roundMoney(subtotal - input.discount + tax);
  if (!Number.isFinite(total)) throw new Error('Sale total is too large.');
  if (input.paymentMethod === 'credit' && (input.receivedAmount ?? 0) > 0) throw new Error('Choose the payment method used for the received amount.');
  const settlement = settlePayment(total, input.receivedAmount ?? (input.paymentMethod === 'credit' ? 0 : total));
  if (settlement.dueAmount > 0 && !input.customerId && !input.customerName.trim()) throw new Error('Enter a customer name for the Receivable Amount.');
  return {
    id,
    orderNumber: `MAN-${id}`,
    customerName: input.customerName.trim() || undefined,
    customerId: input.customerId,
    customerPhone: input.customerPhone,
    paymentChannel: input.paymentChannel,
    paymentReference: input.paymentReference,
    items,
    subtotal,
    tax,
    discount: input.discount,
    total,
    status: 'confirmed',
    ...settlement,
    paymentMethod: input.paymentMethod,
    notes: input.notes.trim() || undefined,
    createdAt: date.toISOString(),
    updatedAt: now.toISOString(),
  };
}