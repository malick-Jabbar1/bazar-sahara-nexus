import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supplierPayableStorage } from "@/lib/supplierPayableStorage";
import { realtimeSyncManager } from "@/lib/realtimeSync";
export function useSupplierLedger() {
  const client = useQueryClient();
  useEffect(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey: ["supplier-ledger"] }); };
    window.addEventListener("supplier-ledger-changed", refresh);
    const storage = (e: StorageEvent) => { if (e.key === "bazar-sahara-supplier-ledger" || e.key === null) refresh(); };
    window.addEventListener("storage", storage);
    const unsubscribe = realtimeSyncManager.onSync(refresh);
    return () => { window.removeEventListener("supplier-ledger-changed", refresh); window.removeEventListener("storage", storage); unsubscribe(); };
  }, [client]);
  return useQuery({ networkMode: "always", queryKey: ["supplier-ledger"], queryFn: () => supplierPayableStorage.getAll() });
}
