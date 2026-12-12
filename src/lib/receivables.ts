import type { Order } from "@/types";

/** Every way a customer can pay, grouped by region so the dropdown stays readable. */
export interface PaymentMethodOption { value: string; label: string; group: string; needsReference?: boolean }

export const PAYMENT_METHOD_OPTIONS: PaymentMethodOption[] = [
  { value: "cash", label: "Cash", group: "Common" },
  { value: "card", label: "Card (POS machine)", group: "Common", needsReference: true },
  { value: "bank", label: "Bank transfer", group: "Common", needsReference: true },
  { value: "jazzcash", label: "JazzCash", group: "Pakistan", needsReference: true },
  { value: "easypaisa", label: "EasyPaisa", group: "Pakistan", needsReference: true },
  { value: "raast", label: "Raast", group: "Pakistan", needsReference: true },
  { value: "sadapay", label: "SadaPay", group: "Pakistan", needsReference: true },
  { value: "nayapay", label: "NayaPay", group: "Pakistan", needsReference: true },
  { value: "upaisa", label: "UPaisa", group: "Pakistan", needsReference: true },
  { value: "cheque", label: "Cheque", group: "Pakistan", needsReference: true },
  { value: "apple_pay", label: "Apple Pay", group: "International", needsReference: true },
  { value: "google_pay", label: "Google Pay", group: "International", needsReference: true },
  { value: "paypal", label: "PayPal", group: "International", needsReference: true },
  { value: "upi", label: "UPI (India)", group: "International", needsReference: true },
  { value: "mada", label: "Mada / STC Pay (Saudi Arabia)", group: "International", needsReference: true },
  { value: "benefitpay", label: "BenefitPay (Gulf)", group: "International", needsReference: true },
  { value: "zelle", label: "Zelle / Venmo (USA)", group: "International", needsReference: true },
  { value: "sepa", label: "SEPA / iDEAL (Europe)", group: "International", needsReference: true },
  { value: "other", label: "Other", group: "Other", needsReference: true },
];

export const paymentMethodLabel = (value?: string) =>
  PAYMENT_METHOD_OPTIONS.find(o => o.value === value)?.label ?? (value ? value.charAt(0).toUpperCase() + value.slice(1) : "—");

/** Maps a detailed method to the order's broad payment method for older reports. */
export function broadMethod(value: string): Order["paymentMethod"] {
  if (value === "cash" || value === "card" || value === "bank") return value;
  if (["raast", "cheque", "sepa", "zelle"].includes(value)) return "bank";
  return "mobile";
}

const round = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

export interface Settlement { paidAmount: number; dueAmount: number; paymentStatus: Order["paymentStatus"] }

/** Splits a bill into what was received now and the receivable amount left. */
export function settlePayment(total: number, received: number): Settlement {
  if (!Number.isFinite(total) || total < 0) throw new Error("Invalid bill total.");
  if (!Number.isFinite(received) || received < 0) throw new Error("Amount received can't be negative.");
  if (received - total > 0.004) throw new Error("Amount received is more than the bill. Give change instead.");
  const paidAmount = round(Math.min(received, total));
  const dueAmount = round(total - paidAmount);
  return { paidAmount, dueAmount, paymentStatus: dueAmount <= 0 ? "paid" : paidAmount > 0 ? "partial" : "pending" };
}

/** What is still owed on one order (older orders without the fields are fully owed when unpaid). */
export function orderDue(order: Pick<Order, "paymentStatus" | "total" | "dueAmount" | "status">): number {
  if (order.status === "cancelled" || order.paymentStatus === "paid" || order.paymentStatus === "refunded") return 0;
  return round(Math.max(0, order.dueAmount ?? order.total));
}

export function orderPaid(order: Pick<Order, "paymentStatus" | "total" | "dueAmount" | "paidAmount" | "status">): number {
  if (order.paidAmount !== undefined) return order.paidAmount;
  return round(order.total - orderDue(order));
}

/** Groups by customer record, or by name + phone for bills without one. */
export function customerKey(order: Pick<Order, "customerId" | "customerName" | "customerPhone">): string | null {
  if (order.customerId) return order.customerId;
  const name = order.customerName?.trim().toLowerCase();
  if (!name) return null;
  return `name:${name}|${(order.customerPhone ?? "").replace(/\D/g, "")}`;
}

export interface ReceivablePayment {
  id: string;
  customerKey: string;
  customerName: string;
  amount: number;
  method: string;
  reference?: string;
  note?: string;
  /** Which bills this payment cleared and by how much. */
  allocations: { orderId: string; orderNumber: string; amount: number }[];
  receivedAt: string;
  receivedBy?: string;
}

export interface CustomerReceivable {
  key: string;
  customerId?: string;
  name: string;
  phone?: string;
  billed: number;
  received: number;
  due: number;
  openBills: number;
  lastSale?: string;
}

export function summarizeReceivables(orders: Order[]): CustomerReceivable[] {
  const map = new Map<string, CustomerReceivable>();
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    const key = customerKey(o);
    if (!key) continue;
    const row = map.get(key) ?? { key, customerId: o.customerId, name: o.customerName || "Customer", phone: o.customerPhone, billed: 0, received: 0, due: 0, openBills: 0 };
    const due = orderDue(o);
    row.billed = round(row.billed + o.total);
    row.received = round(row.received + o.total - due);
    row.due = round(row.due + due);
    if (due > 0) row.openBills += 1;
    if (!row.lastSale || o.createdAt > row.lastSale) row.lastSale = o.createdAt;
    if (!row.phone && o.customerPhone) row.phone = o.customerPhone;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.due - a.due || a.name.localeCompare(b.name));
}

/** Applies a payment to the customer's oldest open bills first. */
export function allocatePayment(orders: Order[], key: string, amount: number) {
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("Enter an amount greater than zero.");
  const open = orders.filter(o => customerKey(o) === key && orderDue(o) > 0)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const totalDue = round(open.reduce((s, o) => s + orderDue(o), 0));
  if (amount - totalDue > 0.004) throw new Error(`Amount is more than the receivable of ${totalDue.toFixed(2)}.`);
  let left = round(amount);
  const allocations: ReceivablePayment["allocations"] = [];
  const updates: { id: string; changes: Partial<Order> }[] = [];
  for (const o of open) {
    if (left <= 0) break;
    const due = orderDue(o);
    const take = round(Math.min(due, left));
    left = round(left - take);
    const newDue = round(due - take);
    allocations.push({ orderId: o.id, orderNumber: o.orderNumber, amount: take });
    updates.push({ id: o.id, changes: {
      paidAmount: round(orderPaid(o) + take), dueAmount: newDue,
      paymentStatus: newDue <= 0 ? "paid" : "partial",
    } });
  }
  return { allocations, updates, remaining: round(totalDue - amount) };
}

export type LedgerEntry = { date: string; kind: "sale" | "payment"; ref: string; debit: number; credit: number; balance: number; detail?: string };

/** Running statement: each bill adds its total, money received at sale and later reduces it. */
export function buildLedger(orders: Order[], payments: ReceivablePayment[], key: string): LedgerEntry[] {
  type Raw = Omit<LedgerEntry, "balance">;
  const raw: Raw[] = [];
  for (const o of orders) {
    if (o.status === "cancelled" || customerKey(o) !== key) continue;
    raw.push({ date: o.createdAt, kind: "sale", ref: o.orderNumber, debit: o.total, credit: 0, detail: "Bill" });
    // Money received at the counter (everything not owed and not paid later).
    const later = payments.flatMap(p => p.allocations).filter(a => a.orderId === o.id).reduce((s, a) => s + a.amount, 0);
    const atSale = round(o.total - orderDue(o) - later);
    if (atSale > 0) raw.push({ date: o.createdAt, kind: "payment", ref: o.orderNumber, debit: 0, credit: atSale, detail: `Paid at sale · ${paymentMethodLabel(o.paymentMethod)}` });
  }
  for (const p of payments) {
    if (p.customerKey !== key) continue;
    raw.push({ date: p.receivedAt, kind: "payment", ref: p.allocations.map(a => a.orderNumber).join(", "), debit: 0, credit: p.amount,
      detail: `Received · ${paymentMethodLabel(p.method)}${p.reference ? ` (${p.reference})` : ""}` });
  }
  raw.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === "sale" ? -1 : 1));
  let balance = 0;
  return raw.map(r => { balance = round(balance + r.debit - r.credit); return { ...r, balance }; });
}

/** Cash flow is money received, not sales revenue; later collections are counted once, on their receipt date. */
export function collectionsReport(orders: Order[], payments: ReceivablePayment[], inPeriod: (date: string) => boolean) {
  let sales = 0, atSaleReceived = 0, laterCollections = 0, cashReceived = 0, digitalReceived = 0, receivable = 0;
  for (const o of orders) {
    if (o.status === 'cancelled' || o.paymentStatus === 'refunded' || !inPeriod(o.createdAt)) continue;
    sales += o.total;
    receivable += orderDue(o);
    const later = payments.flatMap(p => p.allocations).filter(a => a.orderId === o.id).reduce((s,a) => s + a.amount, 0);
    const initial = Math.max(0, round(orderPaid(o) - later));
    atSaleReceived += initial;
    if (o.paymentSplits?.length) {
      const cash = Math.min(initial, o.paymentSplits.filter(p => p.method === 'cash').reduce((s,p) => s+p.amount, 0));
      cashReceived += cash; digitalReceived += initial - cash;
    } else if ((o.paymentChannel ?? o.paymentMethod) === 'cash') cashReceived += initial;
    else digitalReceived += initial;
  }
  for (const p of payments) {
    if (!inPeriod(p.receivedAt)) continue;
    laterCollections += p.amount;
    if (p.method === 'cash') cashReceived += p.amount; else digitalReceived += p.amount;
  }
  return { sales:round(sales), atSaleReceived:round(atSaleReceived), laterCollections:round(laterCollections), cashReceived:round(cashReceived), digitalReceived:round(digitalReceived), totalReceived:round(cashReceived+digitalReceived), receivable:round(receivable) };
}
