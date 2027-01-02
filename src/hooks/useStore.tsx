import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { evaluateLicense, type LicenseInfo, type LicenseVerdict } from "@/lib/storeLicense";
import { getStoreBrand, type StoreBrand } from "@/lib/storeBrand";
import { normalizeBusinessType, type BusinessType } from "@/lib/businessTypes";

const LICENSE_KEY = "bazar-sahara-store-license";
const SEEN_KEY = "bazar-sahara-license-seen";

export interface StoreContext {
  isPlatformAdmin: boolean;
  storeId: string | null;
  verdict: LicenseVerdict | null;
  loading: boolean;
  brand?: StoreBrand;
}

async function loadStore(userId: string) {
  const [paResult, memberResult] = await Promise.all([
    supabase.from("platform_admins").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("store_members").select("store_id").eq("user_id", userId).maybeSingle(),
  ]);
  if (paResult.error || memberResult.error) throw paResult.error || memberResult.error;
  const pa = paResult.data, member = memberResult.data;
  let store: any = null, license: LicenseInfo | null = null;
  if (member?.store_id) {
    const [storeResult, licenseResult] = await Promise.all([
      supabase.from("stores").select("*").eq("id", member.store_id).maybeSingle(),
      supabase.rpc("store_license", { _store_id: member.store_id }),
    ]);
    if(storeResult.error || licenseResult.error) throw storeResult.error || licenseResult.error;
    store = storeResult.data; license = (licenseResult.data as unknown as LicenseInfo) ?? null;
  }
  return { isPlatformAdmin: !!pa, storeId: member?.store_id ?? null, store, license };
}

export function useStore(): StoreContext {
  const { user, loading: authLoading } = useAuth();
  const q = useQuery({ queryKey: ["my-store", user?.id], queryFn: () => loadStore(user!.id), enabled: !!user, retry: 1, refetchInterval: 15 * 60_000 });


  if (!user) return { isPlatformAdmin: false, storeId: null, verdict: null, loading: authLoading };
  const now = Date.now();
  const seenKey = `${SEEN_KEY}:${user.id}`;
  const licenseKey = `${LICENSE_KEY}:${user.id}`;
  const seen = Number(localStorage.getItem(seenKey) || 0);
  if (q.data) {
    if (!q.data.license) return { isPlatformAdmin: q.data.isPlatformAdmin, storeId: q.data.storeId, brand: q.data.store, verdict: null, loading: false };
    localStorage.setItem(licenseKey, JSON.stringify({ user: user.id, storeId: q.data.storeId, license: q.data.license }));
    const serverMs = new Date(q.data.license.server_time).getTime();
    localStorage.setItem(seenKey, String(Math.max(seen, serverMs, now)));
    const verdict = evaluateLicense(q.data.license, now, seen, true);
    return { isPlatformAdmin: q.data.isPlatformAdmin, storeId: q.data.storeId, brand: q.data.store, verdict: q.data.isPlatformAdmin ? { ...verdict, locked: false } : verdict, loading: false };
  }
  if (q.isError) {
    // Offline: use the cached licence with clock-rollback and offline-limit checks.
    try {
      const cached = JSON.parse(localStorage.getItem(licenseKey) || "null");
      if (cached?.user === user.id && cached.storeId && cached.license) {
        const verdict = evaluateLicense(cached.license, now, seen, false);
        if (!verdict.locked) localStorage.setItem(seenKey, String(Math.max(seen, now)));
        return { isPlatformAdmin: false, storeId: cached.storeId, verdict, loading: false };
      }
    } catch { /* ignore */ }
    return { isPlatformAdmin: false, storeId: null, verdict: null, loading: false };
  }
  return { isPlatformAdmin: false, storeId: null, verdict: null, loading: true };
}

/** Live allotted brand on this device. */
export function useStoreBrand(): StoreBrand {
  const [brand, setBrand] = useState(getStoreBrand);
  useEffect(() => {
    const on = () => setBrand(getStoreBrand());
    window.addEventListener("store-brand-changed", on);
    return () => window.removeEventListener("store-brand-changed", on);
  }, []);
  return brand;
}

/** Live Business Type of this device's store. */
export function useBusinessType(): BusinessType {
  return normalizeBusinessType(useStoreBrand().business_type);
}
