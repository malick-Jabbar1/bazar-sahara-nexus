import { storeDeviceStorage, isStoreOwnedKey } from "@/lib/storeDeviceStorage";
// Clears all store business records kept in this browser (products, sales,
// customers, stock, sync queues…) while keeping settings and device identity.

const PREFIX = "bazar-sahara-";
const KEEP = new Set([
  "bazar-sahara-settings",
  "bazar-sahara-version",
  "bazar-sahara-device-id",
  "bazar-sahara-conflict-settings",
]);
const EXTRA_KEYS = [
  "bazar_employees",
  "bazar_redemption_requests",
  "loyalty_transactions",
  "customer_loyalty",
];

export function listStoreDataKeys(store: Storage = storeDeviceStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key) continue;
    if (isStoreOwnedKey(key) && !KEEP.has(key)) keys.push(key);
  }
  return keys;
}

export function clearStoreBusinessData(store: Storage = storeDeviceStorage): number {
  const keys = listStoreDataKeys(store);
  keys.forEach((key) => store.removeItem(key));
  return keys.length;
}
