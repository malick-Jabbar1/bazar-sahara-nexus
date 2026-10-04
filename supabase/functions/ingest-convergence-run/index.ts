import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";
import { checkE2EToken, json } from "../_shared/e2eToken.ts";

const Cycle = z.object({
  cycle: z.number().int().nonnegative(),
  expected: z.number().int().nullable().optional(),
  actual: z.number().int().nullable().optional(),
  diverged: z.boolean().optional(),
  events: z.array(z.unknown()).max(500).optional(),
});

const Body = z.object({
  run_label: z.string().min(1).max(200),
  branch: z.string().max(200).optional(),
  commit_sha: z.string().max(80).optional(),
  ci_run_url: z.string().url().max(500).optional(),
  summary_html_url: z.string().url().max(500).optional(),
  cycles: z.array(Cycle).max(1000),
  raw: z.unknown().optional(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const denied = checkE2EToken(req);
  if (denied) return denied;

  let parsed;
  try {
    parsed = Body.safeParse(await req.json());
  } catch {
    return json({ error: "Invalid JSON" }, 400);
  }
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);
  const b = parsed.data;

  const cycles = b.cycles.map((c) => ({
    ...c,
    diverged: c.diverged ?? (c.expected != null && c.actual != null && c.expected !== c.actual),
  }));
  const failed = cycles.filter((c) => c.diverged).length;

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: run, error } = await db
    .from("convergence_runs")
    .insert({
      run_label: b.run_label,
      branch: b.branch,
      commit_sha: b.commit_sha,
      ci_run_url: b.ci_run_url,
      summary_html_url: b.summary_html_url,
      status: failed > 0 ? "fail" : "pass",
      total_cycles: cycles.length,
      failed_cycles: failed,
      raw: b.raw ?? null,
    })
    .select("id")
    .single();
  if (error) return json({ error: error.message }, 500);

  if (cycles.length) {
    const { error: cErr } = await db.from("convergence_cycles").insert(
      cycles.map((c) => ({
        run_id: run.id,
        cycle: c.cycle,
        expected: c.expected ?? null,
        actual: c.actual ?? null,
        diverged: c.diverged,
        events: c.events ?? null,
      })),
    );
    if (cErr) return json({ error: cErr.message }, 500);
  }
  return json({ id: run.id, status: failed > 0 ? "fail" : "pass", failed_cycles: failed });
});
