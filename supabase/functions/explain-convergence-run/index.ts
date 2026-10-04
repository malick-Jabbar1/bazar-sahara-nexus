import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";
import { z } from "npm:zod@3";

const MODEL = "openai/gpt-6-astra";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const Body = z.object({ run_id: z.string().uuid() });

const SYSTEM = `You are a senior QA engineer analysing an offline-first POS app's realtime-sync chaos test.
Each cycle disconnects clients, mutates records, reconnects, then compares expected vs actual row counts.
Known app behaviour: 60-second conflict window keeps local copy on near-simultaneous edits; deletions propagate via tombstones; full-sync snapshots merge by id/timestamp.
Write concise Markdown with sections: **Summary**, **Divergences** (per cycle: expected, actual, delta), **Likely causes** (ranked, cite timeline evidence), **What to check next**. Under 350 words. If no divergence, say so briefly.`;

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
        { role: "system", content: SYSTEM },
        { role: "user", content: "Convergence run data:\n```json\n" + JSON.stringify(payload).slice(0, 60000) + "\n```" },
      ],
    }),
  });

  if (!upstream.ok || !upstream.body) {
    const text = await upstream.text();
    console.error(`AI gateway failed [${upstream.status}]: ${text}`);
    const msg = upstream.status === 402 ? "AI credits are used up. Add credits to keep using explanations."
      : upstream.status === 429 ? "Too many AI requests right now. Try again in a minute."
      : "The AI request failed.";
    return json({ error: msg, status: upstream.status, details: text.slice(0, 500) }, upstream.status);
  }

  // Pass text deltas through as plain text, and save the full explanation at the end.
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
                controller.enqueue(encoder.encode("\n\n_The AI could not finish this explanation._"));
              }
            } catch { /* partial frame */ }
          }
        }
        if (full.trim()) {
          await db.from("convergence_explanations").insert({ run_id: run.id, model: MODEL, content: full });
        }
        controller.close();
      } catch (e) {
        if (req.signal.aborted) { controller.close(); return; }
        controller.error(e);
      }
    },
  });

  return new Response(stream, {
    headers: { ...corsHeaders, "Content-Type": "text/plain; charset=utf-8" },
  });
});
