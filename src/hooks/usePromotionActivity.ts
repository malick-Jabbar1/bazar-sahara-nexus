import { useEffect, useMemo, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { createPromotionActivity } from "@/lib/promotionActivity";

/** Only Dashboard supplies a store ID; the Super Admin preview cannot report activity. */
export function usePromotionActivity(promotionId: string, storeId?: string | null) {
  const ref = useRef<HTMLElement>(null);
  const activity = useMemo(() => {
    const displayId = crypto.randomUUID();
    return createPromotionActivity(async (kind) => {
      if (!storeId || !navigator.onLine) return false;
      const { data, error } = await supabase.rpc("record_promotion_activity", {
        _promotion_id: promotionId, _store_id: storeId, _display_id: displayId, _kind: kind,
      });
      if (error) throw error;
      return data === true;
    });
  }, [promotionId, storeId]);

  useEffect(() => {
    if (!storeId || !ref.current) return;
    let visible = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const update = () => {
      clearTimeout(timer);
      if (visible && document.visibilityState === "visible") {
        timer = setTimeout(() => { void activity.record("view"); }, 1000);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.5;
      update();
    }, { threshold: [0, 0.5] });
    observer.observe(ref.current);
    document.addEventListener("visibilitychange", update);
    window.addEventListener("online", update);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("online", update);
    };
  }, [activity, storeId]);
  return { ref, onActionClick: () => { if (storeId) void activity.record("click"); } };
}