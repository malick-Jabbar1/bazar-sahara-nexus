import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import type { Order } from "@/types";
const KEY = 'bazar-sahara-financial-order-archive';
/** History deletion is not debt cancellation: retain the bill solely for financial ledgers. */
export const financialArchive = {
  getAll(): Order[] { const raw = storeDeviceStorage.getItem(KEY); return raw ? JSON.parse(raw) : []; },
  save(orders: Order[]): boolean { try { storeDeviceStorage.setItem(KEY, JSON.stringify(orders)); return true; } catch { return false; } },
  merge(remote: Order[]): boolean {
    const map = new Map(financialArchive.getAll().map(o => [o.id, o]));
    for (const o of remote) { const local = map.get(o.id); if (!local || o.updatedAt > local.updatedAt) map.set(o.id, o); }
    return financialArchive.save([...map.values()]);
  },
};
