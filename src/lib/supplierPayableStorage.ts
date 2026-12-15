import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { mergeSupplierEntries, planSupplierEntries, validateSupplierEntry, type SupplierEntry } from "./supplierPayables";
export const SUPPLIER_LEDGER_KEY = "bazar-sahara-supplier-ledger";
export const supplierPayableStorage = {
  getAll(): SupplierEntry[] {
    const raw = storeDeviceStorage.getItem(SUPPLIER_LEDGER_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) throw new Error("Supplier ledger could not be read. Restore a valid backup.");
    data.forEach(validateSupplierEntry);
    return data;
  },
  save(entries: SupplierEntry[]) {
    try { storeDeviceStorage.setItem(SUPPLIER_LEDGER_KEY, JSON.stringify(entries)); return true; } catch { return false; }
  },
  post(additions: SupplierEntry[]) {
    const next = planSupplierEntries(supplierPayableStorage.getAll(), additions);
    if (!supplierPayableStorage.save(next)) throw new Error("Could not save the supplier ledger on this device.");
    window.dispatchEvent(new Event("supplier-ledger-changed"));
    return additions;
  },
  merge(remote: SupplierEntry[]) {
    const next = mergeSupplierEntries(supplierPayableStorage.getAll(), remote);
    if (!supplierPayableStorage.save(next)) throw new Error("Could not save synchronized supplier entries.");
    window.dispatchEvent(new Event("supplier-ledger-changed"));
  },
};
