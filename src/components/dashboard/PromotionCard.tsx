import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ExternalLink, Megaphone, Play, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PLATFORM_APP } from "@/lib/platform";
import { isInternalLink, type StorePromotion } from "@/lib/promotions";
import { useStorePromotions } from "@/hooks/useStorePromotions";
import { useStore } from "@/hooks/useStore";
import { usePromotionActivity } from "@/hooks/usePromotionActivity";

const BUCKET = "store-promotions";

async function signedUrl(path: string) {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) throw error ?? new Error("Media unavailable");
  return data.signedUrl;
}

/** One promotion. The video loads only after the viewer taps Play, so no mobile data is used before that. */
export function PromotionView({ promo, onDismiss, trackingStoreId }: { promo: StorePromotion; onDismiss?: () => void; trackingStoreId?: string | null }) {
  const activity = usePromotionActivity(promo.id, trackingStoreId);
  const [playing, setPlaying] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [imageBroken, setImageBroken] = useState(false);
  const image = useQuery({
    queryKey: ["promotion-image", promo.image_path],
    queryFn: () => signedUrl(promo.image_path!),
    enabled: !!promo.image_path,
    staleTime: 50 * 60_000,
    retry: false,
  });
  const hasVideo = promo.video_kind !== "none";
  const poster = !imageBroken && image.data ? image.data : promo.video_kind === "youtube" && !promo.image_path && !imageBroken ? `https://i.ytimg.com/vi/${promo.youtube_id}/hqdefault.jpg` : null;

  const play = async () => {
    setProblem("");
    if (!navigator.onLine) { setProblem("Connect to the internet to play this video."); return; }
    if (promo.video_kind === "youtube") { setPlaying(`https://www.youtube-nocookie.com/embed/${promo.youtube_id}?autoplay=1&rel=0`); return; }
    try { setPlaying(await signedUrl(promo.video_path!)); }
    catch { setProblem("This video could not be opened. Please try again."); }
  };

  return (
    <article ref={activity.ref} className="relative overflow-hidden rounded-xl border border-primary/40 bg-card/80 shadow-elegant backdrop-blur-sm" aria-label={`Promotion: ${promo.title}`}>
      <div className={`grid gap-0 ${poster || hasVideo ? "md:grid-cols-[minmax(0,340px)_1fr]" : ""}`}>
        {(poster || hasVideo) && (
          <div className="relative aspect-video w-full bg-muted">
            {playing ? (
              promo.video_kind === "youtube" ? (
                <iframe className="h-full w-full" src={playing} title={promo.title} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              ) : (
                <video className="h-full w-full bg-black" src={playing} controls autoPlay playsInline onError={() => { setPlaying(null); setProblem("This video could not be played on this device."); }} />
              )
            ) : (
              <>
                {poster && <img src={poster} alt="" className="h-full w-full object-cover" onError={() => setImageBroken(true)} />}
                {hasVideo && (
                  <button type="button" onClick={play} aria-label={`Play video: ${promo.title}`} className="absolute inset-0 flex items-center justify-center bg-black/30 transition-colors hover:bg-black/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <span className="flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-glow"><Play className="h-8 w-8 translate-x-0.5" /></span>
                  </button>
                )}
              </>
            )}
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-primary"><Megaphone className="h-4 w-4 shrink-0" /><span className="min-w-0 break-words">From {PLATFORM_APP.name}</span></p>
            {onDismiss && (
              <Button type="button" variant="ghost" size="sm" className="-mr-2 -mt-1 shrink-0 gap-1" onClick={onDismiss}>
                <X className="h-4 w-4" />Don't show again
              </Button>
            )}
          </div>
          <h2 className="break-words text-xl font-bold text-foreground">{promo.title}</h2>
          {promo.message && <p className="whitespace-pre-wrap break-words text-base text-muted-foreground">{promo.message}</p>}
          {problem && <p role="alert" className="text-base text-warning">{problem}</p>}
          {promo.button_label && promo.button_url && (
            <div>
              {isInternalLink(promo.button_url) ? (
                <Button asChild variant="business"><Link to={promo.button_url} onClick={activity.onActionClick}>{promo.button_label}</Link></Button>
              ) : (
                <Button asChild variant="business"><a href={promo.button_url} target="_blank" rel="noopener noreferrer" onClick={activity.onActionClick}>{promo.button_label}<ExternalLink className="ml-2 h-4 w-4" /></a></Button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

/** Dashboard slot: shows the store's targeted promotions one at a time; renders nothing when there are none. */
export function DashboardPromotions() {
  const { storeId } = useStore();
  const { promotions, dismiss } = useStorePromotions();
  const [index, setIndex] = useState(0);
  if (!promotions.length) return null;
  const current = promotions[Math.min(index, promotions.length - 1)];
  const move = (step: number) => setIndex((i) => (Math.min(i, promotions.length - 1) + step + promotions.length) % promotions.length);
  return (
    <section aria-label="Promotions" className="space-y-2">
      <PromotionView key={`${storeId}:${current.id}`} promo={current} trackingStoreId={storeId} onDismiss={() => { dismiss(current.id); setIndex(0); }} />
      {promotions.length > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => move(-1)} aria-label="Previous promotion"><ChevronLeft className="h-4 w-4" /></Button>
          <span className="text-base text-muted-foreground">{Math.min(index, promotions.length - 1) + 1} of {promotions.length}</span>
          <Button type="button" variant="outline" size="sm" onClick={() => move(1)} aria-label="Next promotion"><ChevronRight className="h-4 w-4" /></Button>
        </div>
      )}
    </section>
  );
}
