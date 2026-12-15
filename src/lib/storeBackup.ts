import { storeDeviceStorage, isStoreOwnedKey, getActiveStoreId } from "@/lib/storeDeviceStorage";
/** Full device backup of the store's local records (everything under the app's storage prefix). */
const PREFIX = "bazar-sahara-";
const EXCLUDE = new Set(["bazar-sahara-store-license", "bazar-sahara-license-seen", "bazar-sahara-device-id"]);

export interface StoreBackupFile { app: "mj-pos"; version: 1; createdAt: string; store: string; storeId?: string; checksum: string; data: Record<string, string> }

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function buildBackup(storeName: string, source: Storage = storeDeviceStorage): Promise<StoreBackupFile> {
  const data: Record<string, string> = {};
  for (let i = 0; i < source.length; i++) {
    const k = source.key(i)!;
    if (isStoreOwnedKey(k) && !EXCLUDE.has(k)) data[k] = source.getItem(k) ?? "";
  }
  return { app: "mj-pos", version: 1, createdAt: new Date().toISOString(), store: storeName, storeId: getActiveStoreId() ?? undefined, checksum: await sha256(JSON.stringify(data)), data };
}

/** Validates a backup and restores it, replacing this device's store records. Returns the restored key count. */
export async function restoreBackup(text: string, target: Storage = storeDeviceStorage): Promise<number> {
  let file: StoreBackupFile;
  try { file = JSON.parse(text); } catch { throw new Error("This is not a valid backup file."); }
  if (file?.app !== "mj-pos" || !file.data || Array.isArray(file.data) || typeof file.data !== "object") throw new Error("This is not a valid backup file.");
  if ((await sha256(JSON.stringify(file.data))) !== file.checksum) throw new Error("The backup file is damaged or was edited.");
  if(target === storeDeviceStorage && file.storeId && file.storeId !== getActiveStoreId()) throw new Error("This backup belongs to another store. Sign in to that store before restoring.");
  const keys = Object.keys(file.data).filter((k) => isStoreOwnedKey(k) && !EXCLUDE.has(k));
  const existing: string[] = [];
  for (let i = 0; i < target.length; i++) { const k = target.key(i)!; if (isStoreOwnedKey(k) && !EXCLUDE.has(k)) existing.push(k); }
  const before = new Map(existing.map(k => [k, target.getItem(k)!]));
  try { existing.forEach((k) => target.removeItem(k)); keys.forEach((k) => target.setItem(k, file.data[k])); }
  catch(e) { keys.forEach(k=>target.removeItem(k)); before.forEach((v,k)=>target.setItem(k,v)); throw e; }
  return keys.length;
}

export const backupFileName = (store: string) => `${store.replace(/[^a-z0-9]+/gi, "-")}-backup-${new Date().toISOString().slice(0, 10)}.json`;
