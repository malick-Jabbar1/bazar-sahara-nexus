import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const MODEL = "openai/gpt-6-astra";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.union([
  z.object({ mode: z.literal("ask"), question: z.string().trim().min(3).max(1000) }),
  z.object({ mode: z.literal("patterns"), run_ids: z.array(z.string().uuid()).min(2).max(50) }),
  z.object({ run_id: z.string().uuid(), mode: z.enum(["explain", "compare"]).default("explain") }),
]);

const SYSTEM = `You are a senior QA engineer analysing an offline-first POS app's realtime-sync chaos test.
Each cycle disconnects clients, mutates records, reconnects, then compares expected vs actual row counts.
Known app behaviour: 60-second conflict window keeps local copy on near-simultaneous edits; deletions propagate via tombstones; full-sync snapshots merge by id/timestamp.
Write concise Markdown with sections: **Summary**, **Divergences** (per cycle: expected, actual, delta), **Likely causes** (ranked, cite timeline evidence), **What to check next**. Under 350 words. If no divergence, say so briefly.`;

const ASK_SYSTEM = `You answer QA engineers' questions about the convergence (chaos/realtime-sync) run history of an offline-first POS app.
You get up to 200 recent runs as JSON: id, label, date, branch, commit, status, total_cycles, failed_cycles and diverged cycles (cycle, expected, actual).
Rules: use ONLY this data; quote concrete numbers (counts, rates, dates, deltas) as evidence; when you mention a run, link it as [run label](run:<id>) using its exact id; if the data cannot answer, say so.
Format: short Markdown — a direct answer first, then **Evidence** bullets, then **Trend** (if relevant). Under 300 words.`;

const PATTERNS_SYSTEM = `You analyse a QA-selected set of convergence (chaos/realtime-sync) runs of an offline-first POS app to find RECURRING cycle mismatch patterns.
Each run has id, label, date, status and cycles (cycle, expected, actual, diverged, last timeline events for diverged cycles).
Known app behaviour: 60-second conflict window keeps local copy on near-simultaneous edits; deletions propagate via tombstones; full-sync snapshots merge by id/timestamp.
Rules: use ONLY this data; every pattern must cite evidence (cycle numbers, expected vs actual, delta, quoted event lines) and link every run it involves as [run label](run:<id>) using the exact id.
Format: Markdown — **Patterns** (each: name, how many of the selected runs show it, evidence, likely cause), **Runs without a pattern**, **What to fix first**. Under 450 words.`;

const COMPARE_SYSTEM = `You are a senior QA engineer analysing an offline-first POS app's realtime-sync chaos test history.
You get one TARGET run and up to 15 PAST failed runs (cycle expected/actual counts and recent timeline events of diverged cycles).
Known app behaviour: 60-second conflict window keeps local copy on near-simultaneous edits; deletions propagate via tombstones; full-sync snapshots merge by id/timestamp.
Write concise Markdown with sections: **Most similar past runs** (label, date, why similar: same cycle position, same delta sign/size, same event kinds), **Recurring failure patterns** (each with how many runs show it and a short evidence quote), **Is the target run a new or known failure?**, **Suggested fix priority**. Under 400 words. If there are no past failed runs, say so and summarise the target only.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") ?? "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: claims, error: authErr } = await userClient.auth.getClaims(authHeader.replace("Bearer ", ""));
  if (authErr || !claims?.claims?.sub) return json({ error: "Unauthorized" }, 401);
  const userId = claims.claims.sub as string;

  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: isAdmin } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) return json({ error: "Admins only" }, 403);

  let parsed;
  try { parsed = Body.safeParse(await req.json()); } catch { return json({ error: "Invalid JSON" }, 400); }
  if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);

  if (parsed.data.mode === "ask") {
    const { data: hist } = await db.from("convergence_runs")
      .select("id,run_label,created_at,branch,commit_sha,status,total_cycles,failed_cycles")
      .order("created_at", { ascending: false }).limit(200);
    const ids = (hist ?? []).map((r) => r.id);
    const { data: dc } = ids.length
      ? await db.from("convergence_cycles").select("run_id,cycle,expected,actual").in("run_id", ids).eq("diverged", true)
      : { data: [] as { run_id: string; cycle: number; expected: number | null; actual: number | null }[] };
    const history = (hist ?? []).map((r) => ({
      id: r.id, label: r.run_label, date: r.created_at, branch: r.branch, commit: r.commit_sha?.slice(0, 7),
      status: r.status, total_cycles: r.total_cycles, failed_cycles: r.failed_cycles,
      diverged: (dc ?? []).filter((c) => c.run_id === r.id).map(({ cycle, expected, actual }) => ({ cycle, expected, actual })),
    }));
    return streamAnswer(req, ASK_SYSTEM,
      "Run history:\n```json\n" + JSON.stringify(history).slice(0, 90000) + "\n```\n\nQuestion: " + parsed.data.question, null);
  }

  if (parsed.data.mode === "patterns") {
    const { data: sel } = await db.from("convergence_runs")
      .select("id,run_label,created_at,status,total_cycles,failed_cycles").in("id", parsed.data.run_ids);
    if (!sel?.length) return json({ error: "Runs not found" }, 404);
    const { data: cyc } = await db.from("convergence_cycles")
      .select("run_id,cycle,expected,actual,diverged,events").in("run_id", sel.map((r) => r.id)).order("cycle");
    const data = sel.map((r) => ({
      id: r.id, label: r.run_label, date: r.created_at, status: r.status,
      cycles: (cyc ?? []).filter((c) => c.run_id === r.id).map((c) => ({
        cycle: c.cycle, expected: c.expected, actual: c.actual, diverged: c.diverged,
        events: c.diverged && Array.isArray(c.events) ? (c.events as unknown[]).slice(-8) : undefined,
      })),
    }));
    return streamAnswer(req, PATTERNS_SYSTEM, "Selected runs:\n```json\n" + JSON.stringify(data).slice(0, 90000) + "\n```", null);
  }

  const { data: run } = await db.from("convergence_runs").select("*").eq("id", parsed.data.run_id).maybeSingle();
  if (!run) return json({ error: "Run not found" }, 404);
  const { data: cycles } = await db
    .from("convergence_cycles").select("cycle,expected,actual,diverged,events")
    .eq("run_id", run.id).order("cycle");

  const payload = {
    run: { label: run.run_label, branch: run.branch, commit: run.commit_sha, status: run.status, total_cycles: run.total_cycles, failed_cycles: run.failed_cycles },
    cycles: (cycles ?? []).map((c) => ({
      ...c,
      events: Array.isArray(c.events) ? (c.events as unknown[]).slice(-40) : c.events,
    })),
  };

  const mode = parsed.data.mode;
  let systemPrompt = SYSTEM;
  let userContent = "Convergence run data:\n```json\n" + JSON.stringify(payload).slice(0, 60000) + "\n```";
  if (mode === "compare") {
    const { data: past } = await db.from("convergence_runs")
      .select("id,run_label,created_at,branch,total_cycles,failed_cycles")
      .eq("status", "fail").neq("id", run.id).order("created_at", { ascending: false }).limit(15);
    const ids = (past ?? []).map((r) => r.id);
    const { data: pastCycles } = ids.length
      ? await db.from("convergence_cycles").select("run_id,cycle,expected,actual,events").in("run_id", ids).eq("diverged", true)
      : { data: [] as { run_id: string; cycle: number; expected: number | null; actual: number | null; events: unknown }[] };
    const history = (past ?? []).map((r) => ({
      label: r.run_label, date: r.created_at, branch: r.branch, total_cycles: r.total_cycles, failed_cycles: r.failed_cycles,
      diverged: (pastCycles ?? []).filter((c) => c.run_id === r.id).map((c) => ({
        cycle: c.cycle, expected: c.expected, actual: c.actual,
        events: Array.isArray(c.events) ? (c.events as unknown[]).slice(-10) : null,
      })),
    }));
    systemPrompt = COMPARE_SYSTEM;
    userContent = "TARGET run:\n```json\n" + JSON.stringify(payload).slice(0, 30000) +
      "\n```\n\nPAST failed runs:\n```json\n" + JSON.stringify(history).slice(0, 60000) + "\n```";
  }

  return streamAnswer(req, systemPrompt, userContent, async (full) => {
    await db.from("convergence_explanations").insert({ run_id: run.id, model: MODEL, content: full, kind: mode });
  });
});

async function streamAnswer(req: Request, systemPrompt: string, userContent: string, onDone: ((full: string) => Promise<void>) | null) {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) return json({ error: "AI is not configured" }, 500);

  const upstream = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    signal: req.signal,
    headers: { "Content-Type": "application/json", "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify({
      model: MODEL,
      stream: true,
      store: false,
      reasoning: { effort: "low", summary: "auto" },
      include: ["reasoning.encrypted_content"],
      input: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userContent },
      ],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text();
    console.error(`AI gateway failed [${upstream.status}]: ${text}`);
    const msg = upstream.status === 402 ? "AI credits are used up. Add credits to keep using AI answers."
      : upstream.status === 429 ? "Too many AI requests right now. Try again in a minute."
      : "The AI request failed.";
    return json({ error: msg, status: upstream.status, details: text.slice(0, 500) }, upstream.status);
  }

  let full = "";
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buf = "";
  const stream = new ReadableStream({
    async start(controller) {
      const reader = upstream.body!.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const evt = JSON.parse(data);
              if (evt.type === "response.output_text.delta" && typeof evt.delta === "string") {
                full += evt.delta;
                controller.enqueue(encoder.encode(evt.delta));
              } else if (evt.type === "response.failed" || evt.type === "error") {
                controller.enqueue(encoder.encode("\n\n_The AI could not finish this answer._"));
              }
            } catch { /* partial frame */ }
          }
        }
        if (full.trim() && onDone) await onDone(full);
        controller.close();
      } catch (e) {
        if (req.signal.aborted) { controller.close(); return; }
        controller.error(e);
      }
    },
  });

  return new Response(stream, { headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" } });
}
