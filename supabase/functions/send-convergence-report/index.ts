import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const Body = z.object({ trigger: z.enum(["cron", "test"]) });
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Settings = {
  enabled: boolean; recipients: string[]; frequency: "daily" | "weekly"; send_hour_utc: number; weekday: number;
  include_pass_rate: boolean; include_mismatches: boolean; include_recent_runs: boolean; app_url: string | null;
  last_sent_at: string | null;
};

export function isDue(s: Settings, now = new Date()): boolean {
  if (!s.enabled || !s.recipients.length) return false;
  if (now.getUTCHours() !== s.send_hour_utc) return false;
  if (s.frequency === "weekly" && now.getUTCDay() !== s.weekday) return false;
  return !s.last_sent_at || now.getTime() - new Date(s.last_sent_at).getTime() > 20 * 3600_000;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  let parsed;
  try { parsed = Body.safeParse(await req.json()); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);

  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  if (parsed.data.trigger === "test") {
    const auth = req.headers.get("Authorization") ?? "";
    const uc = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: c } = await uc.auth.getClaims(auth.replace("Bearer ", ""));
    if (!c?.claims?.sub) return json({ error: "Unauthorized" }, 401);
    const { data: ok } = await db.rpc("has_role", { _user_id: c.claims.sub, _role: "admin" });
    if (!ok) return json({ error: "Admins only" }, 403);
  }

  const { data: s } = await db.from("convergence_report_settings").select("*").eq("id", 1).maybeSingle();
  if (!s) return json({ skipped: "no settings" });
  const settings = s as Settings;
  const now = new Date();

  if (parsed.data.trigger === "cron") {
    if (!isDue(settings, now)) return json({ skipped: "not due" });
    // Single-flight: claim this send slot only if nobody else did.
    let q = db.from("convergence_report_settings").update({ last_sent_at: now.toISOString() }).eq("id", 1);
    q = settings.last_sent_at ? q.eq("last_sent_at", settings.last_sent_at) : q.is("last_sent_at", null);
    const { data: claimed } = await q.select("id");
    if (!claimed?.length) return json({ skipped: "already sent" });
  } else if (!settings.recipients.length) {
    return json({ error: "Add at least one recipient first" }, 400);
  }

  const days = settings.frequency === "daily" ? 1 : 7;
  const since = new Date(now.getTime() - days * 86400_000).toISOString();
  const { data: runs } = await db.from("convergence_runs")
    .select("id,run_label,created_at,status,total_cycles,failed_cycles")
    .gte("created_at", since).order("created_at", { ascending: false }).limit(500);
  const list = runs ?? [];
  const ids = list.map((r) => r.id);
  const { data: mism } = ids.length
    ? await db.from("convergence_cycles").select("run_id,cycle,expected,actual").in("run_id", ids).eq("diverged", true)
    : { data: [] as { run_id: string; cycle: number; expected: number | null; actual: number | null }[] };

  const passed = list.filter((r) => r.status === "pass").length;
  const rate = list.length ? Math.round((passed / list.length) * 100) : null;
  const byCycle = new Map<number, number>();
  (mism ?? []).forEach((m) => byCycle.set(m.cycle, (byCycle.get(m.cycle) ?? 0) + 1));
  const base = (settings.app_url ?? "").replace(/\/+$/, "");
  const link = (id: string) => base ? `${base}/admin/convergence?run=${id}` : "";

  const sections: string[] = [];
  if (settings.include_pass_rate) {
    sections.push(`<h3>Pass rate</h3><p><b>${rate == null ? "No runs" : rate + "%"}</b> — ${passed} of ${list.length} runs passed in the last ${days === 1 ? "24 hours" : "7 days"}.</p>`);
  }
  if (settings.include_mismatches) {
    const rows = [...byCycle.entries()].sort((a, b) => b[1] - a[1])
      .map(([c, n]) => `<tr><td>Cycle ${c}</td><td>${n}</td></tr>`).join("");
    sections.push(`<h3>Cycle mismatches</h3>${rows ? `<table cellpadding="4" border="1" style="border-collapse:collapse"><tr><th>Cycle</th><th>Mismatched runs</th></tr>${rows}</table>` : "<p>No mismatches.</p>"}`);
  }
  if (settings.include_recent_runs) {
    const items = list.slice(0, 10).map((r) => {
      const label = `${esc(r.run_label)} — ${r.status === "fail" ? "FAILED" : "passed"} (${r.failed_cycles}/${r.total_cycles} mismatched)`;
      const href = link(r.id);
      return `<li>${href ? `<a href="${esc(href)}">${label}</a>` : label}</li>`;
    }).join("");
    sections.push(`<h3>Recent runs</h3>${items ? `<ul>${items}</ul>` : "<p>No runs in this period.</p>"}`);
  }
  const html = `<div style="font-family:sans-serif"><h2>Convergence report</h2>${sections.join("")}</div>`;

  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return json({ error: "Email is not configured" }, 500);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Bazar Sahara QA <onboarding@resend.dev>",
      to: settings.recipients,
      subject: `${parsed.data.trigger === "test" ? "[Test] " : ""}Convergence report — ${rate == null ? "no runs" : rate + "% pass"}`,
      html,
    }),
  });
  const text = await res.text();
  await db.from("convergence_report_settings")
    .update({ last_error: res.ok ? null : `[${res.status}] ${text.slice(0, 300)}` }).eq("id", 1);
  if (!res.ok) return json({ error: "Email provider rejected the send", status: res.status, details: text.slice(0, 500) }, 502);
  return json({ sent: true, runs: list.length });
});
