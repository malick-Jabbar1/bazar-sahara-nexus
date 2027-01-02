import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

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
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Something went wrong" }, 400);
  }
});
