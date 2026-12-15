import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { financialArchive } from "./financialArchive";
import { orderStorage } from "@/lib/storage";
import { allocatePayment, type ReceivablePayment } from "@/lib/receivables";

const KEY = "bazar-sahara-receivable-payments";
export const receivableStorage = {
  getOrders() { const map = new Map(financialArchive.getAll().map(o => [o.id, o])); for (const o of orderStorage.getAll()) map.set(o.id, o); return [...map.values()]; },
  getAll(): ReceivablePayment[] {
    const text = storeDeviceStorage.getItem(KEY);
    if (!text) return [];
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) throw new Error("Payment history could not be read.");
    return parsed;
  },
  save(payments: ReceivablePayment[]): boolean {
    try { storeDeviceStorage.setItem(KEY, JSON.stringify(payments)); return true; } catch { return false; }
  },
  /** Append-only payment history: a repeated sync must never record a receipt twice. */
  merge(remote: ReceivablePayment[]) {
    const all = new Map(receivableStorage.getAll().map(p => [p.id, p]));
    for (const p of remote) if (!all.has(p.id)) all.set(p.id, p);
    if (!receivableStorage.save([...all.values()])) throw new Error("Could not save payment history.");
  },
  receive(input: Omit<ReceivablePayment, "id" | "allocations">, id: string = crypto.randomUUID()): ReceivablePayment {
    const before = receivableStorage.getOrders();
    const live = orderStorage.getAll();
    const archived = financialArchive.getAll();
    const payments = receivableStorage.getAll();
    if (payments.some(p => p.id === id)) throw new Error("This payment has already been saved.");
    const plan = allocatePayment(before, input.customerKey, input.amount);
    const payment = { ...input, id, amount: Math.round(input.amount * 100) / 100, allocations: plan.allocations };
    const now = new Date().toISOString();
    const after = before.map(o => {
      const update = plan.updates.find(u => u.id === o.id);
      return update ? { ...o, ...update.changes, updatedAt: now } : o;
    });
    if (!receivableStorage.save([...payments, payment])) throw new Error("Could not save this payment on this device.");
    const liveIds = new Set(live.map(o => o.id));
    if (!orderStorage.save(after.filter(o => liveIds.has(o.id))) || !financialArchive.save(after.filter(o => !liveIds.has(o.id)))) {
      orderStorage.save(live); financialArchive.save(archived);
      receivableStorage.save(payments);
      throw new Error("Could not update bills. The payment has not been recorded.");
    }
    window.dispatchEvent(new Event("receivables-changed"));
    return payment;
  },
};
