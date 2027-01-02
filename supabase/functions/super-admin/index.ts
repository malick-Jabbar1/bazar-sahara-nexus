import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
const ROLES = ["admin", "manager", "cashier", "stock_keeper"];
const PLANS = ["monthly", "yearly", "forever"];
const STORE_FIELDS = ["name", "tagline", "logo_url", "owner_name", "phone", "whatsapp", "email", "address", "tax_number",
  "primary_color", "accent_color", "invoice_terms", "invoice_footer", "plan_type", "fee", "currency", "renewal_date",
  "status", "grace_days", "modules", "notes", "business_type"];
const BUSINESS_TYPES = ["karyana", "wholesale", "general_retail", "bakery", "restaurant", "garments", "pharmacy", "hardware"];
const USERNAME = /^[a-zA-Z0-9._-]{3,30}$/;
const PROMO_BUCKET = "store-promotions";
const uuid = z.string().uuid();
const when = z.string().datetime({ offset: true }).nullable();
const promotionSchema = z.object({
  id: uuid,
  title: z.string().trim().min(2).max(120),
  message: z.string().trim().max(600),
  image_path: z.string().max(300).nullable(),
  video_kind: z.enum(["none", "upload", "youtube"]),
  video_path: z.string().max(300).nullable(),
  youtube_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/).nullable(),
  button_label: z.string().trim().min(1).max(40).nullable(),
  button_url: z.string().trim().max(500).regex(/^(https:\/\/[^\s]+|\/[a-zA-Z][^\s]*)$/).nullable(),
  audience: z.enum(["all", "stores", "business", "plan"]),
  target_store_ids: z.array(uuid).max(1000),
  target_business_types: z.array(z.enum(BUSINESS_TYPES as [string, ...string[]])).max(BUSINESS_TYPES.length),
  target_plans: z.array(z.enum(PLANS as [string, ...string[]])).max(PLANS.length),
  active: z.boolean(),
  priority: z.number().int().min(0).max(100),
  starts_at: when,
  ends_at: when,
}).strict();

/** Cross-field rules a promotion must satisfy; returns the cleaned row. */
function cleanPromotion(p: z.infer<typeof promotionSchema>) {
  const ownsPath = (path: string | null) => path === null || (path.startsWith(`${p.id}/`) && !path.includes("..") && path.split("/").length === 2);
  if (!ownsPath(p.image_path) || !ownsPath(p.video_path)) throw new Error("Upload the image or video again");
  if (p.video_kind === "upload" && !p.video_path) throw new Error("Choose a video file to upload");
  if (p.video_kind === "youtube" && !p.youtube_id) throw new Error("Paste a valid YouTube link");
  if ((p.button_label === null) !== (p.button_url === null)) throw new Error("Enter both the button text and its link, or leave both empty");
  if (p.audience === "stores" && !p.target_store_ids.length) throw new Error("Choose at least one store");
  if (p.audience === "business" && !p.target_business_types.length) throw new Error("Choose at least one business type");
  if (p.audience === "plan" && !p.target_plans.length) throw new Error("Choose at least one plan");
  if (p.starts_at && p.ends_at && new Date(p.ends_at) <= new Date(p.starts_at)) throw new Error("The end date must be after the start date");
  return {
    ...p,
    video_path: p.video_kind === "upload" ? p.video_path : null,
    youtube_id: p.video_kind === "youtube" ? p.youtube_id : null,
    target_store_ids: p.audience === "stores" ? p.target_store_ids : [],
    target_business_types: p.audience === "business" ? p.target_business_types : [],
    target_plans: p.audience === "plan" ? p.target_plans : [],
    updated_at: new Date().toISOString(),
  };
}

function pickStore(input: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of STORE_FIELDS) if (k in input) out[k] = input[k] === "" ? null : input[k];
  if (out.plan_type && !PLANS.includes(String(out.plan_type))) throw new Error("Choose Monthly, Yearly or Forever");
  if ("business_type" in out && !BUSINESS_TYPES.includes(String(out.business_type))) throw new Error("Choose a business type");
  if (out.status && !["active", "blocked"].includes(String(out.status))) throw new Error("Invalid status");
  if (out.plan_type === "forever") out.renewal_date = null;
  return out;
}

/** Next renewal: extend from the later of today or the current renewal date. */
function extendRenewal(plan: string, current: string | null): string | null {
  if (plan === "forever") return null;
  const today = new Date(); today.setUTCHours(0, 0, 0, 0);
  const base = current && new Date(current) > today ? new Date(current) : today;
  if (plan === "monthly") base.setUTCMonth(base.getUTCMonth() + 1);
  else base.setUTCFullYear(base.getUTCFullYear() + 1);
  return base.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!, service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Sign in again" }, 401);

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: u } = await userClient.auth.getUser();
  if (!u.user) return json({ error: "Sign in again" }, 401);
  const { data: isAdmin } = await userClient.rpc("is_platform_admin", { _user_id: u.user.id });
  if (isAdmin !== true) return json({ error: "Only the Super Admin can do this" }, 403);

  const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
  let body: Record<string, any>;
  try { body = await req.json(); } catch { return json({ error: "Invalid request" }, 400); }

  async function createLogin(storeId: string, username: string, password: string, role: string, displayName: string, email?: string) {
    if (!USERNAME.test(username)) throw new Error("Username: 3–30 letters, numbers, dot, dash or underscore");
    if (typeof password !== "string" || password.length < 8 || password.length > 72) throw new Error("Password needs at least 8 characters");
    if (!ROLES.includes(role)) throw new Error("Invalid role");
    const { data: taken } = await admin.from("profiles").select("user_id").ilike("username", username).maybeSingle();
    if (taken) throw new Error("That username is already used");
    const loginEmail = email?.trim() || `${username.toLowerCase()}@stores.mjpos.app`;
    const { data, error } = await admin.auth.admin.createUser({
      email: loginEmail, password, email_confirm: true,
      user_metadata: { username, display_name: displayName || username },
    });
    if (error || !data.user) throw new Error(error?.message?.includes("already") ? "That email already has an account" : "Login could not be created");
    const id = data.user.id;
    await admin.from("profiles").update({ username, display_name: displayName || username, must_change_password: false }).eq("user_id", id);
    await admin.from("user_roles").delete().eq("user_id", id);
    await admin.from("user_roles").insert({ user_id: id, role });
    await admin.from("store_members").insert({ store_id: storeId, user_id: id });
    await admin.from("store_credentials").insert({ store_id: storeId, user_id: id, username, role, issued_password: null });
    return id;
  }

  /** Removes every uploaded file of a promotion except the ones still in use. */
  async function pruneMedia(promotionId: string, keep: Array<string | null>) {
    const { data: files } = await admin.storage.from(PROMO_BUCKET).list(promotionId, { limit: 100 });
    const stale = (files ?? []).map((f) => `${promotionId}/${f.name}`).filter((path) => !keep.includes(path));
    if (stale.length) await admin.storage.from(PROMO_BUCKET).remove(stale);
  }

  try {
    switch (body.action) {
      case "create_store": {
        const fields = pickStore(body.store ?? {});
        if (!String(fields.name ?? "").trim()) throw new Error("Enter the business name");
        if (fields.plan_type !== "forever" && !fields.renewal_date) fields.renewal_date = extendRenewal(String(fields.plan_type ?? "monthly"), null);
        const { data: store, error } = await admin.from("stores").insert(fields).select().single();
        if (error) throw new Error("Store could not be saved");
        try {
          await createLogin(store.id, String(body.username ?? "").trim(), body.password, "admin", String(fields.owner_name ?? fields.name), body.email);
        } catch (e) {
          await admin.from("stores").delete().eq("id", store.id);
          throw e;
        }
        return json({ store });
      }
      case "update_store": {
        const fields = pickStore(body.store ?? {});
        fields.updated_at = new Date().toISOString();
        const { error } = await admin.from("stores").update(fields).eq("id", body.store_id);
        if (error) throw new Error("Store could not be updated");
        return json({ ok: true });
      }
      case "add_login": {
        const id = await createLogin(body.store_id, String(body.username ?? "").trim(), body.password, String(body.role ?? "cashier"), String(body.display_name ?? ""), body.email);
        return json({ user_id: id });
      }
      case "reset_password": {
        const pw = body.password;
        if (typeof pw !== "string" || pw.length < 8 || pw.length > 72) throw new Error("Password needs at least 8 characters");
        const { data: cred } = await admin.from("store_credentials").select("user_id").eq("user_id", body.user_id).maybeSingle();
        if (!cred) throw new Error("Login not found");
        const { error } = await admin.auth.admin.updateUserById(body.user_id, { password: pw });
        if (error) throw new Error("Password could not be reset");
        await admin.from("store_credentials").update({ issued_password: null, changed_by_user: false, updated_at: new Date().toISOString() }).eq("user_id", body.user_id);
        return json({ ok: true });
      }
      case "record_payment": {
        const amount = Number(body.amount);
        if (!(amount > 0)) throw new Error("Enter an amount above zero");
        if (!String(body.method ?? "").trim()) throw new Error("Choose a payment method");
        const { data: store } = await admin.from("stores").select("plan_type, renewal_date").eq("id", body.store_id).single();
        if (!store) throw new Error("Store not found");
        const next = extendRenewal(store.plan_type, store.renewal_date);
        await admin.from("store_payments").insert({
          store_id: body.store_id, amount, method: body.method, reference: body.reference || null, note: body.note || null,
          period_start: store.renewal_date, period_end: next, recorded_by: u.user.id,
        });
        await admin.from("stores").update({ renewal_date: next, status: "active", updated_at: new Date().toISOString() }).eq("id", body.store_id);
        return json({ renewal_date: next });
      }
      case "set_status": {
        if (!["active", "blocked"].includes(body.status)) throw new Error("Invalid status");
        await admin.from("stores").update({ status: body.status, updated_at: new Date().toISOString() }).eq("id", body.store_id);
        return json({ ok: true });
      }
      case "save_promotion": {
        const parsed = promotionSchema.safeParse(body.promotion);
        if (!parsed.success) return json({ error: "Check the promotion details and try again", fields: parsed.error.flatten().fieldErrors }, 400);
        const row = cleanPromotion(parsed.data);
        for (const path of [row.image_path, row.video_path]) {
          if (!path) continue;
          const { data: found } = await admin.storage.from(PROMO_BUCKET).list(row.id, { limit: 100, search: path.split("/")[1] });
          if (!found?.some((f) => `${row.id}/${f.name}` === path)) throw new Error("Upload the image or video again");
        }
        const { error } = await admin.from("store_promotions").upsert(row);
        if (error) throw new Error("Promotion could not be saved");
        await pruneMedia(row.id, [row.image_path, row.video_path]);
        return json({ ok: true });
      }
      case "set_promotion_active": {
        const id = uuid.safeParse(body.promotion_id);
        if (!id.success || typeof body.active !== "boolean") return json({ error: "Invalid request" }, 400);
        const { data, error } = await admin.from("store_promotions").update({ active: body.active, updated_at: new Date().toISOString() }).eq("id", id.data).select("id");
        if (error || !data?.length) throw new Error("Promotion not found");
        return json({ ok: true });
      }
      case "delete_promotion": {
        const id = uuid.safeParse(body.promotion_id);
        if (!id.success) return json({ error: "Invalid request" }, 400);
        const { error } = await admin.from("store_promotions").delete().eq("id", id.data);
        if (error) throw new Error("Promotion could not be deleted");
        await pruneMedia(id.data, []);
        return json({ ok: true });
      }
      case "delete_store": {
        const id = uuid.safeParse(body.store_id);
        const name = z.string().trim().min(1).max(200).safeParse(body.confirm_name);
        if (!id.success || !name.success) return json({ error: "Type the store name exactly to confirm" }, 400);
        const { data: result, error } = await admin.rpc("delete_store_records", { _store_id: id.data, _confirm_name: name.data });
        if (error) throw new Error(/Type the store name|Store not found/.test(error.message) ? error.message : "Store could not be deleted");
        const removable: string[] = result?.removable ?? [];
        const members: string[] = result?.members ?? [];
        let failed = 0;
        for (const userId of removable) {
          const { error: removeError } = await admin.auth.admin.deleteUser(userId);
          if (removeError) failed++;
        }
        await admin.from("audit_log").insert({
          performed_by: u.user.id, action: "delete_store",
          details: { store_id: id.data, store_name: result?.store_name, logins_removed: removable.length - failed, logins_kept: members.length - removable.length, logins_failed: failed },
        });
        return json({ ok: true, logins_removed: removable.length - failed, logins_kept: members.length - removable.length, logins_failed: failed });
      }
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Something went wrong" }, 400);
  }
});
