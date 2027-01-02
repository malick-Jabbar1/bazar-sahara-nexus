import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useStore } from "@/hooks/useStore";
import { storeDeviceStorage } from "@/lib/storeDeviceStorage";
import { visiblePromotions, type StorePromotion } from "@/lib/promotions";

// Deliberately outside the store-records key family: platform ads are not business records,
// so Backup & Restore and Reset leave them alone.
const CACHE_KEY = "pbe-promotions-cache";
const DISMISSED_KEY = "pbe-promotions-dismissed";

function read<T>(key: string, fallback: T): T {
  try { const value = JSON.parse(storeDeviceStorage.getItem(key) || "null"); return Array.isArray(value) ? (value as unknown as T) : fallback; }
  catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { storeDeviceStorage.setItem(key, JSON.stringify(value)); } catch { /* no store selected or storage full: ads are optional */ }
}

/** Promotions the Super Admin targeted at this store; falls back to the last fetched list when offline. */
export function useStorePromotions() {
  const { storeId } = useStore();
  const [dismissed, setDismissed] = useState<string[]>(() => read<string[]>(DISMISSED_KEY, []));
  const q = useQuery({
    queryKey: ["store-promotions", storeId],
    enabled: !!storeId,
    retry: 1,
    refetchInterval: 15 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_store_promotions");
      if (error) throw error;
      const list = (data ?? []) as StorePromotion[];
      write(CACHE_KEY, list);
      return list;
    },
  });
  const source = q.data ?? (q.isError ? read<StorePromotion[]>(CACHE_KEY, []) : []);
  const dismiss = useCallback((id: string) => {
    setDismissed((prev) => { const next = Array.from(new Set([...prev, id])); write(DISMISSED_KEY, next); return next; });
  }, []);
  return { promotions: visiblePromotions(source, dismissed, Date.now()), dismiss };
}
