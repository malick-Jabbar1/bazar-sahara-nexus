import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import type { OrderItem, Product } from "@/types";
import type { SaleMode } from "@/lib/saleMode";

/** Stored under the store prefix, so Backup & Restore and store reset already cover it. */
export const HELD_BILLS_KEY = "bazar-sahara-held-bills";

export interface HeldCustomer { customerId: string; customerName: string; customerEmail: string; customerPhone: string }
export interface HeldBill {
  id: string; label: string; heldAt: string; heldBy?: string;
  saleMode: SaleMode; items: OrderItem[]; customer: HeldCustomer;
  discount: number; notes: string; subtotal: number;
}
const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** A parked bill keeps the cart and customer only; payment, coupon and points are entered again at checkout. */
export function buildHeldBill(input: { label?: string; items: OrderItem[]; customer: HeldCustomer; saleMode: SaleMode; discount: number; notes: string; heldBy?: string }, id: string, now: string): HeldBill {
  if (!input.items.length) throw new Error("Add at least one product before holding the bill.");
  if (input.items.some(i => !Number.isFinite(i.quantity) || i.quantity <= 0 || !Number.isFinite(i.price) || i.price <= 0 || !Number.isFinite(i.total))) throw new Error("Correct the highlighted quantity or amount before holding the bill.");
  const label = (input.label ?? "").trim().slice(0, 60) || input.customer.customerName.trim() || `Bill ${new Date(now).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
  const discount = Number.isFinite(input.discount) ? Math.max(0, Math.min(100, input.discount)) : 0;
  return { id, label, heldAt: now, heldBy: input.heldBy, saleMode: input.saleMode, items: input.items.map(i => ({ ...i })), customer: { ...input.customer }, discount, notes: input.notes, subtotal: round(input.items.reduce((s, i) => s + i.total, 0)) };
}

/** Stock is not reserved while a bill is parked, so every line is checked again against today's products. */
export function resumeHeldBill(bill: HeldBill, products: Product[]): { items: OrderItem[]; problems: string[] } {
  const items: OrderItem[] = [], problems: string[] = [];
  for (const item of bill.items) {
    const product = products.find(p => p.id === item.productId);
    if (!product || !product.isActive) { problems.push(`${item.productName} is no longer available`); continue; }
    if (item.quantity > product.stock) { problems.push(`${item.productName}: only ${product.stock} ${product.unit} in stock`); continue; }
    items.push({ ...item, unit: product.unit, nameTranslations: product.translations ?? item.nameTranslations });
  }
  return { items, problems };
}

export const heldBillStorage = {
  getAll(): HeldBill[] {
    const raw = storeDeviceStorage.getItem(HELD_BILLS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error("Held bills could not be read.");
    return data;
  },
  save(bills: HeldBill[]): boolean {
    try { storeDeviceStorage.setItem(HELD_BILLS_KEY, JSON.stringify(bills)); return true; } catch { return false; }
  },
  add(bill: HeldBill) {
    const all = heldBillStorage.getAll();
    if (all.some(b => b.id === bill.id)) throw new Error("This bill is already on hold.");
    if (!heldBillStorage.save([...all, bill])) throw new Error("Could not hold this bill on this device. The bill is still open.");
  },
  remove(id: string) {
    const all = heldBillStorage.getAll();
    if (!heldBillStorage.save(all.filter(b => b.id !== id))) throw new Error("Could not update held bills on this device.");
  },
};
