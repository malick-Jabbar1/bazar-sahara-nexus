import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Eye, Megaphone, MousePointerClick, Plus, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { superAdminCall } from "@/lib/superAdminApi";
import { BUSINESS_TYPES, businessLabel } from "@/lib/businessTypes";
import {
  PROMOTION_PLANS, STATUS_LABEL, audienceLabel, blankPromotion, mediaProblem, parseYouTubeId, promotionProblem, promotionStatus,
  type AdminPromotion, type PromotionAudience, type PromotionVideoKind,
} from "@/lib/promotions";
import { PromotionView } from "@/components/dashboard/PromotionCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

type StoreOption = { id: string; name: string };
const BUCKET = "store-promotions";
const STATUS_CLASS: Record<string, string> = { live: "bg-success/20 text-success", paused: "bg-muted text-muted-foreground", scheduled: "bg-warning/30 text-warning", ended: "bg-destructive/20 text-destructive" };

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null);
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : null);

async function upload(promotionId: string, file: File) {
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const path = `${promotionId}/${crypto.randomUUID()}-${safe}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
  if (error) throw new Error("The file could not be uploaded. Check your connection and try again.");
  return path;
}

export function PromotionControls({ stores }: { stores: StoreOption[] }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<AdminPromotion | null>(null);
  const [preview, setPreview] = useState<AdminPromotion | null>(null);
  const [removing, setRemoving] = useState<AdminPromotion | null>(null);
  const q = useQuery({
    queryKey: ["admin-promotions"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("store_promotions").select("*").order("priority", { ascending: false }).order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return (data ?? []) as AdminPromotion[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-promotions"] });
  const toggle = useMutation({
    mutationFn: (p: AdminPromotion) => superAdminCall({ action: "set_promotion_active", promotion_id: p.id, active: !p.active }),
    onSuccess: (_d, p) => { toast.success(p.active ? "Promotion paused" : "Promotion switched on"); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (p: AdminPromotion) => superAdminCall({ action: "delete_promotion", promotion_id: p.id }),
    onSuccess: () => { toast.success("Promotion deleted"); setRemoving(null); refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const now = Date.now();
  const storeName = (id: string) => stores.find((s) => s.id === id)?.name;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Promotions</h2>
          <p className="mt-2 text-muted-foreground">Ads appear on the store Dashboard only — never on New Sale or printed receipts. Videos play only when tapped.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" className="gap-2" disabled={q.isFetching} onClick={() => q.refetch()}><RefreshCw className="h-4 w-4" />Refresh counts</Button>
          <Button className="gap-2" onClick={() => setEditing(blankPromotion(crypto.randomUUID()))}><Plus className="h-4 w-4" />New promotion</Button>
        </div>
      </div>
      <p className="text-sm text-muted-foreground">Lifetime counts since tracking began. A view means at least half the ad was visible for one second, or its action button was tapped. Clicks count action-button taps once per display, not video plays. New Dashboard visits can count again; previews and offline activity do not count. Totals refresh every minute.</p>

      {q.isLoading ? <p role="status">Loading promotions…</p> : q.isError ? (
        <p role="alert">Promotions could not be loaded. <Button variant="outline" onClick={() => q.refetch()}>Retry</Button></p>
      ) : !q.data?.length ? (
        <div className="rounded-xl border bg-card p-8 text-center">
          <Megaphone className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">No promotions yet. Create one to show an offer, image or video to your stores.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {q.data.map((p) => {
            const status = promotionStatus(p, now);
            return (
              <article key={p.id} className="flex flex-col gap-3 rounded-xl border bg-card p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-xl font-bold">{p.title}</h3>
                  <Badge className={STATUS_CLASS[status]}>{STATUS_LABEL[status]}</Badge>
                </div>
                {p.message && <p className="line-clamp-3 whitespace-pre-wrap break-words text-muted-foreground">{p.message}</p>}
                <div className="grid grid-cols-2 gap-3" aria-label={`Activity for ${p.title}`}>
                  <div className="rounded-lg border bg-muted/30 p-3"><p className="flex items-center gap-2 text-sm text-muted-foreground"><Eye className="h-4 w-4" />Views</p><p className="mt-1 text-2xl font-bold text-primary" data-testid={`promotion-views-${p.id}`}>{(p.view_count ?? 0).toLocaleString()}</p></div>
                  <div className="rounded-lg border bg-muted/30 p-3"><p className="flex items-center gap-2 text-sm text-muted-foreground"><MousePointerClick className="h-4 w-4" />Clicks</p><p className="mt-1 text-2xl font-bold text-primary" data-testid={`promotion-clicks-${p.id}`}>{(p.click_count ?? 0).toLocaleString()}</p></div>
                </div>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt className="text-muted-foreground">Shown to</dt><dd className="break-words">{audienceLabel(p, storeName, businessLabel)}</dd>
                  <dt className="text-muted-foreground">Media</dt><dd>{[p.image_path && "Image", p.video_kind === "upload" && "Uploaded video", p.video_kind === "youtube" && "YouTube video"].filter(Boolean).join(" + ") || "Text only"}</dd>
                  <dt className="text-muted-foreground">Schedule</dt><dd>{when(p.starts_at) ?? "Starts immediately"} → {when(p.ends_at) ?? "No end date"}</dd>
                  <dt className="text-muted-foreground">Priority</dt><dd>{p.priority}</dd>
                </dl>
                <div className="mt-auto flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setEditing(p)}>Edit</Button>
                  <Button size="sm" variant="outline" onClick={() => setPreview(p)}>Preview</Button>
                  <Button size="sm" variant={p.active ? "secondary" : "default"} disabled={toggle.isPending} onClick={() => toggle.mutate(p)}>{p.active ? "Pause" : "Switch on"}</Button>
                  <Button size="sm" variant="destructive" onClick={() => setRemoving(p)}>Delete</Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog open={!!editing} onOpenChange={(v) => !v && setEditing(null)}>
        <DialogContent className="max-h-[90svh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.updated_at ? "Edit promotion" : "New promotion"}</DialogTitle>
            <DialogDescription>Only use images and videos you own or are allowed to share.</DialogDescription>
          </DialogHeader>
          {editing && <PromotionEditor key={editing.id} promotion={editing} stores={stores} done={() => { setEditing(null); refresh(); }} />}
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(v) => !v && setPreview(null)}>
        <DialogContent className="max-h-[90svh] max-w-3xl overflow-y-auto">
          <DialogHeader><DialogTitle>Preview</DialogTitle><DialogDescription>This is how the promotion appears on a store Dashboard.</DialogDescription></DialogHeader>
          {preview && <PromotionView promo={preview} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!removing} onOpenChange={(v) => !v && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this promotion?</AlertDialogTitle>
            <AlertDialogDescription>"{removing?.title}" and its uploaded image or video will be removed for every store. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep promotion</AlertDialogCancel>
            <AlertDialogAction disabled={remove.isPending} onClick={(e) => { e.preventDefault(); if (removing) remove.mutate(removing); }}>{remove.isPending ? "Deleting…" : "Delete promotion"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function PromotionEditor({ promotion, stores, done }: { promotion: AdminPromotion; stores: StoreOption[]; done: () => void }) {
  const [form, setForm] = useState<AdminPromotion>(promotion);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [youtube, setYoutube] = useState(promotion.youtube_id ? `https://youtu.be/${promotion.youtube_id}` : "");
  const set = (patch: Partial<AdminPromotion>) => setForm((f) => ({ ...f, ...patch }));
  const toggleIn = (key: "target_store_ids" | "target_business_types" | "target_plans", id: string, on: boolean) =>
    set({ [key]: on ? Array.from(new Set([...form[key], id])) : form[key].filter((x) => x !== id) } as Partial<AdminPromotion>);

  const save = useMutation({
    mutationFn: async () => {
      const draft: AdminPromotion = {
        ...form, title: form.title.trim(), message: form.message.trim(),
        button_label: form.button_label?.trim() || null, button_url: form.button_url?.trim() || null,
        youtube_id: form.video_kind === "youtube" ? parseYouTubeId(youtube) : null,
        video_path: form.video_kind === "upload" ? form.video_path : null,
      };
      const problem = promotionProblem(draft, { video: !!videoFile })
        ?? (imageFile ? mediaProblem("image", imageFile) : undefined)
        ?? (draft.video_kind === "upload" && videoFile ? mediaProblem("video", videoFile) : undefined);
      if (problem) throw new Error(problem);
      if (imageFile) draft.image_path = await upload(draft.id, imageFile);
      if (draft.video_kind === "upload" && videoFile) draft.video_path = await upload(draft.id, videoFile);
      const { updated_at: _u, created_at: _c, view_count: _v, click_count: _clicks, ...promotionFields } = draft;
      return superAdminCall({ action: "save_promotion", promotion: promotionFields });
    },
    onSuccess: () => { toast.success("Promotion saved"); done(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="space-y-2"><Label htmlFor="promo-title">Title</Label><Input id="promo-title" required maxLength={120} value={form.title} onChange={(e) => set({ title: e.target.value })} /></div>
      <div className="space-y-2"><Label htmlFor="promo-message">Message</Label><Textarea id="promo-message" maxLength={600} rows={3} value={form.message} onChange={(e) => set({ message: e.target.value })} /></div>

      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 font-semibold">Image and video</legend>
        <div className="space-y-2">
          <Label htmlFor="promo-image">Image (PNG, JPG or WebP, up to 2 MB)</Label>
          <Input id="promo-image" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
          {form.image_path && !imageFile && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">An image is attached. <Button type="button" size="sm" variant="outline" onClick={() => set({ image_path: null })}>Remove image</Button></p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="promo-video-kind">Video</Label>
          <Select value={form.video_kind} onValueChange={(v) => set({ video_kind: v as PromotionVideoKind })}>
            <SelectTrigger id="promo-video-kind"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No video</SelectItem>
              <SelectItem value="upload">Upload a video file</SelectItem>
              <SelectItem value="youtube">YouTube link</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {form.video_kind === "upload" && (
          <div className="space-y-2">
            <Label htmlFor="promo-video">Video file (MP4 or WebM, up to 50 MB)</Label>
            <Input id="promo-video" type="file" accept="video/mp4,video/webm" onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)} />
            {form.video_path && !videoFile && <p className="text-sm text-muted-foreground">A video is attached. Choose a new file to replace it.</p>}
          </div>
        )}
        {form.video_kind === "youtube" && (
          <div className="space-y-2">
            <Label htmlFor="promo-youtube">YouTube link</Label>
            <Input id="promo-youtube" placeholder="https://youtu.be/…" value={youtube} onChange={(e) => setYoutube(e.target.value)} />
            {youtube && !parseYouTubeId(youtube) && <p role="alert" className="text-sm text-warning">This is not a recognised YouTube video link.</p>}
          </div>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="promo-button">Button text (optional)</Label><Input id="promo-button" maxLength={40} placeholder="Learn more" value={form.button_label ?? ""} onChange={(e) => set({ button_label: e.target.value })} /></div>
        <div className="space-y-2"><Label htmlFor="promo-link">Button link</Label><Input id="promo-link" maxLength={500} placeholder="https://… or /software" value={form.button_url ?? ""} onChange={(e) => set({ button_url: e.target.value })} /></div>
      </div>

      <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 font-semibold">Who sees it</legend>
        <div className="space-y-2">
          <Label htmlFor="promo-audience">Show to</Label>
          <Select value={form.audience} onValueChange={(v) => set({ audience: v as PromotionAudience })}>
            <SelectTrigger id="promo-audience"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stores</SelectItem>
              <SelectItem value="stores">Chosen stores</SelectItem>
              <SelectItem value="business">A Business Type</SelectItem>
              <SelectItem value="plan">A plan</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {form.audience === "stores" && (
          <div className="grid max-h-52 gap-2 overflow-y-auto sm:grid-cols-2">
            {stores.map((s) => (
              <label key={s.id} className="flex items-center gap-2"><Checkbox checked={form.target_store_ids.includes(s.id)} onCheckedChange={(v) => toggleIn("target_store_ids", s.id, v === true)} /><span className="min-w-0 break-words">{s.name}</span></label>
            ))}
            {!stores.length && <p className="text-sm text-muted-foreground">No stores yet.</p>}
          </div>
        )}
        {form.audience === "business" && (
          <div className="grid gap-2 sm:grid-cols-2">
            {BUSINESS_TYPES.map((b) => (
              <label key={b.id} className="flex items-center gap-2"><Checkbox checked={form.target_business_types.includes(b.id)} onCheckedChange={(v) => toggleIn("target_business_types", b.id, v === true)} /><span>{businessLabel(b.id)}</span></label>
            ))}
          </div>
        )}
        {form.audience === "plan" && (
          <div className="flex flex-wrap gap-4">
            {PROMOTION_PLANS.map((p) => (
              <label key={p.id} className="flex items-center gap-2"><Checkbox checked={form.target_plans.includes(p.id)} onCheckedChange={(v) => toggleIn("target_plans", p.id, v === true)} /><span>{p.label}</span></label>
            ))}
          </div>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2"><Label htmlFor="promo-start">Start (optional)</Label><Input id="promo-start" type="datetime-local" value={toLocalInput(form.starts_at)} onChange={(e) => set({ starts_at: fromLocalInput(e.target.value) })} /></div>
        <div className="space-y-2"><Label htmlFor="promo-end">End (optional)</Label><Input id="promo-end" type="datetime-local" value={toLocalInput(form.ends_at)} onChange={(e) => set({ ends_at: fromLocalInput(e.target.value) })} /></div>
        <div className="space-y-2"><Label htmlFor="promo-priority">Priority (0–100)</Label><Input id="promo-priority" type="number" min={0} max={100} step={1} value={form.priority} onChange={(e) => set({ priority: Number(e.target.value) })} /></div>
      </div>

      <label className="flex items-center gap-3"><Switch checked={form.active} onCheckedChange={(v) => set({ active: v })} /><span>{form.active ? "Switched on — stores will see it within its dates" : "Paused — no store sees it yet"}</span></label>

      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save promotion"}</Button>
    </form>
  );
}
