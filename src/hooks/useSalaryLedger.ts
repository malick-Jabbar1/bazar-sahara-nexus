import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { salaryStorage, SALARY_LEDGER_EVENT, SALARY_LEDGER_KEY } from "@/lib/salaryStorage";
import { realtimeSyncManager } from "@/lib/realtimeSync";
import { getActiveStoreId } from "@/lib/storeDeviceStorage";

/** Device records only, so it must run with no internet (the default pauses offline). */
export const salaryLedgerQuery = (storeId: string | null) => ({ networkMode: "always" as const, queryKey: ["salary-ledger", storeId], queryFn: () => salaryStorage.getAll() });

/** Salary entries for the signed-in store, refreshed when another tab or till changes them. */
export function useSalaryLedger() {
  const client = useQueryClient();
  const storeId = getActiveStoreId();
  useEffect(() => {
    const refresh = () => { void client.invalidateQueries({ queryKey: ["salary-ledger"] }); };
    window.addEventListener(SALARY_LEDGER_EVENT, refresh);
    const storage = (e: StorageEvent) => { if (e.key === null || e.key.endsWith(SALARY_LEDGER_KEY)) refresh(); };
    window.addEventListener("storage", storage);
    const unsubscribe = realtimeSyncManager.onSync(refresh);
    return () => { window.removeEventListener(SALARY_LEDGER_EVENT, refresh); window.removeEventListener("storage", storage); unsubscribe(); };
  }, [client]);
  return useQuery(salaryLedgerQuery(storeId));
}
