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

export function listStoreDataKeys(store: Storage = localStorage): string[] {
  const keys: string[] = [];
  for (let i = 0; i < store.length; i++) {
    const key = store.key(i);
    if (!key) continue;
    if ((key.startsWith(PREFIX) && !KEEP.has(key)) || EXTRA_KEYS.includes(key)) keys.push(key);
  }
  return keys;
}

export function clearStoreBusinessData(store: Storage = localStorage): number {
  const keys = listStoreDataKeys(store);
  keys.forEach((key) => store.removeItem(key));
  return keys.length;
}
