#!/usr/bin/env node
/**
 * Upload chaos/convergence results to the app's Convergence Runs page.
 *
 *   node scripts/upload-convergence.mjs [test-results/pos-chaos-reconnect]
 *
 * Env: SUPABASE_FUNCTIONS_URL (https://<ref>.supabase.co/functions/v1), E2E_PROVISION_TOKEN,
 *      optional RUN_LABEL, GITHUB_REF_NAME, GITHUB_SHA, CI_RUN_URL, SUMMARY_HTML_URL, E2E_CHAOS_CYCLES.
 * Exits 0 even when upload is not configured so it never fails a CI run.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

function walk(dir, name, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, name, out);
    else if (e === name) out.push(p);
  }
  return out;
}

export function buildPayload(root, env = process.env) {
  const cycles = new Map();
  let raw = null;
  for (const cePath of walk(root, "cycle-events.json")) {
    const ce = JSON.parse(readFileSync(cePath, "utf8"));
    const fsPath = cePath.replace(/cycle-events\.json$/, "failure-summary.json");
    const fs = existsSync(fsPath) ? JSON.parse(readFileSync(fsPath, "utf8")) : null;
    raw = { failureSummary: fs, runCorrelationId: ce.runCorrelationId };
    for (const c of ce.cycles ?? []) {
      if (typeof c.cycle !== "number") continue;
      if (!cycles.has(c.cycle)) cycles.set(c.cycle, { cycle: c.cycle, events: (c.events ?? []).slice(-200) });
    }
    const conv = fs?.convergence;
    if (conv && typeof conv.cycle === "number") {
      const entry = cycles.get(conv.cycle) ?? { cycle: conv.cycle, events: [] };
      entry.expected = typeof conv.expected === "number" ? conv.expected : null;
      entry.actual = typeof conv.actual === "number" ? conv.actual : null;
      entry.diverged = true;
      cycles.set(conv.cycle, entry);
    }
  }
  if (cycles.size === 0) {
    const n = Number(env.E2E_CHAOS_CYCLES || 0);
    for (let i = 1; i <= n; i++) cycles.set(i, { cycle: i, diverged: false });
  }
  const strip = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""));
  return strip({
    run_label: env.RUN_LABEL || `chaos ${new Date().toISOString().slice(0, 16)}`,
    branch: env.GITHUB_REF_NAME,
    commit_sha: env.GITHUB_SHA,
    ci_run_url: env.CI_RUN_URL,
    summary_html_url: env.SUMMARY_HTML_URL,
    cycles: [...cycles.values()].sort((a, b) => a.cycle - b.cycle),
    raw,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const root = process.argv[2] || "test-results";
  const base = process.env.SUPABASE_FUNCTIONS_URL;
  const token = process.env.E2E_PROVISION_TOKEN;
  if (!base || !token) {
    console.log("upload-convergence: SUPABASE_FUNCTIONS_URL / E2E_PROVISION_TOKEN not set — skipping");
    process.exit(0);
  }
  const payload = buildPayload(root);
  const res = await fetch(`${base}/ingest-convergence-run`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-e2e-token": token },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  console.log(`upload-convergence [${res.status}]: ${text}`);
  if (!res.ok) console.log(`::warning::Convergence upload failed (${res.status})`);
}
