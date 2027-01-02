/** Pure rules for Super Admin promotions shown on store Dashboards. */
export type PromotionAudience = "all" | "stores" | "business" | "plan";
export type PromotionVideoKind = "none" | "upload" | "youtube";

/** What a store device receives and caches. */
export interface StorePromotion {
  id: string;
  title: string;
  message: string;
  image_path: string | null;
  video_kind: PromotionVideoKind;
  video_path: string | null;
  youtube_id: string | null;
  button_label: string | null;
  button_url: string | null;
  priority: number;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string;
}

/** The full record the Super Admin edits. */
export interface AdminPromotion extends StorePromotion {
  view_count?: number;
  click_count?: number;
  audience: PromotionAudience;
  target_store_ids: string[];
  target_business_types: string[];
  target_plans: string[];
  active: boolean;
  created_at?: string;
}

export const PROMOTION_PLANS = [
  { id: "monthly", label: "Monthly" },
  { id: "yearly", label: "Yearly" },
  { id: "forever", label: "Forever" },
] as const;

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const VIDEO_TYPES = ["video/mp4", "video/webm"];
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export function blankPromotion(id: string): AdminPromotion {
  return {
    id, title: "", message: "", image_path: null, video_kind: "none", video_path: null, youtube_id: null,
    button_label: null, button_url: null, priority: 0, starts_at: null, ends_at: null, updated_at: "",
    audience: "all", target_store_ids: [], target_business_types: [], target_plans: [], active: false,
  };
}

/** Accepts the usual YouTube link shapes or a bare 11-character video ID. */
export function parseYouTubeId(input: string): string | null {
  const text = (input || "").trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  let url: URL;
  try { url = new URL(text); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^(www\.|m\.)/, "").toLowerCase();
  let id: string | null = null;
  if (host === "youtu.be") id = url.pathname.split("/")[1] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (url.pathname === "/watch") id = url.searchParams.get("v");
    else {
      const match = url.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
      id = match ? match[1] : null;
    }
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

/** A button may open a secure web link or a page inside the app; nothing else. */
export function isAllowedButtonUrl(url: string): boolean {
  return /^(https:\/\/[^\s]+|\/[a-zA-Z][^\s]*)$/.test(url) && url.length <= 500;
}
export const isInternalLink = (url: string) => url.startsWith("/");

export type PromotionStatus = "paused" | "scheduled" | "ended" | "live";
export function promotionStatus(p: Pick<AdminPromotion, "active" | "starts_at" | "ends_at">, now: number): PromotionStatus {
  if (!p.active) return "paused";
  if (p.ends_at && new Date(p.ends_at).getTime() <= now) return "ended";
  if (p.starts_at && new Date(p.starts_at).getTime() > now) return "scheduled";
  return "live";
}
export const STATUS_LABEL: Record<PromotionStatus, string> = { paused: "Paused", scheduled: "Scheduled", ended: "Ended", live: "Showing now" };

/** Cached promotions are rechecked on the device so an ended ad disappears even offline. */
export function visiblePromotions(list: StorePromotion[], dismissed: string[], now: number): StorePromotion[] {
  const hidden = new Set(dismissed);
  return list
    .filter((p) => !hidden.has(p.id))
    .filter((p) => !p.starts_at || new Date(p.starts_at).getTime() <= now)
    .filter((p) => !p.ends_at || new Date(p.ends_at).getTime() > now)
    .sort((a, b) => b.priority - a.priority);
}

export function audienceLabel(p: AdminPromotion, storeName: (id: string) => string | undefined, businessName: (id: string) => string): string {
  if (p.audience === "all") return "All stores";
  if (p.audience === "stores") return p.target_store_ids.map((id) => storeName(id) ?? "Removed store").join(", ") || "No store chosen";
  if (p.audience === "business") return p.target_business_types.map(businessName).join(", ") || "No business type chosen";
  return p.target_plans.map((id) => PROMOTION_PLANS.find((x) => x.id === id)?.label ?? id).join(", ") || "No plan chosen";
}

/** First problem that stops a promotion from being saved, or undefined when it is complete. */
export function promotionProblem(p: AdminPromotion, pending: { video?: boolean } = {}): string | undefined {
  const title = p.title.trim();
  if (title.length < 2 || title.length > 120) return "Enter a title of 2 to 120 characters";
  if (p.message.length > 600) return "Keep the message under 600 characters";
  if (p.video_kind === "upload" && !p.video_path && !pending.video) return "Choose a video file to upload";
  if (p.video_kind === "youtube" && !p.youtube_id) return "Paste a valid YouTube link";
  const label = (p.button_label ?? "").trim(), url = (p.button_url ?? "").trim();
  if (!!label !== !!url) return "Enter both the button text and its link, or leave both empty";
  if (label.length > 40) return "Keep the button text under 40 characters";
  if (url && !isAllowedButtonUrl(url)) return "The button link must start with https:// or be an app page such as /software";
  if (p.audience === "stores" && !p.target_store_ids.length) return "Choose at least one store";
  if (p.audience === "business" && !p.target_business_types.length) return "Choose at least one business type";
  if (p.audience === "plan" && !p.target_plans.length) return "Choose at least one plan";
  if (!Number.isInteger(p.priority) || p.priority < 0 || p.priority > 100) return "Priority must be a whole number from 0 to 100";
  if (p.starts_at && p.ends_at && new Date(p.ends_at).getTime() <= new Date(p.starts_at).getTime()) return "The end date must be after the start date";
  return undefined;
}

export function mediaProblem(kind: "image" | "video", file: { size: number; type: string }): string | undefined {
  if (kind === "image") {
    if (!IMAGE_TYPES.includes(file.type)) return "Use a PNG, JPG or WebP image";
    if (file.size === 0 || file.size > MAX_IMAGE_BYTES) return "Use an image under 2 MB";
    return undefined;
  }
  if (!VIDEO_TYPES.includes(file.type)) return "Use an MP4 or WebM video";
  if (file.size === 0 || file.size > MAX_VIDEO_BYTES) return "Use a video under 50 MB";
  return undefined;
}

/** Delete Store is allowed only when the typed name matches the store name exactly. */
export function deleteStoreConfirmed(storeName: string, typed: string): boolean {
  return storeName.trim().length > 0 && typed.trim() === storeName.trim();
}
