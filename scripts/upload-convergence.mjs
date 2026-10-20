#!/usr/bin/env node
/**
 * Upload chaos/convergence results to the app's Convergence Runs page.
 *
 *   node scripts/upload-convergence.mjs [test-results/pos-chaos-reconnect]
 *
 * Env: SUPABASE_FUNCTIONS_URL (https://<ref>.supabase.co/functions/v1), E2E_PROVISION_TOKEN,
 *      optional RUN_LABEL, GITHUB_REF_NAME, GITHUB_SHA, CI_RUN_URL, SUMMARY_HTML_URL, E2E_CHAOS_CYCLES.
 * Skips when unconfigured; configured upload failures fail the step.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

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
  const artifacts = walk(root, "cycle-events.json").map((path) => {
    const summaryPath = path.replace(/cycle-events\.json$/, "failure-summary.json");
    return { path, summary: existsSync(summaryPath) ? JSON.parse(readFileSync(summaryPath, "utf8")) : null };
  }).sort((a, b) => (b.summary?.attempt ?? 0) - (a.summary?.attempt ?? 0) || a.path.localeCompare(b.path));
  // Each upload represents the latest attempt, not a mixture of retry snapshots.
  for (const artifact of artifacts.slice(0, 1)) {
    const cePath = artifact.path;
    const ce = JSON.parse(readFileSync(cePath, "utf8"));
    const fs = artifact.summary;
    raw = { failureSummary: fs, runCorrelationId: ce.runCorrelationId };
    for (const c of ce.cycles ?? []) {
      if (typeof c.cycle !== "number") continue;
      if (!cycles.has(c.cycle)) cycles.set(c.cycle, { cycle: c.cycle, events: (c.events ?? []).slice(-200) });
    }
    const conv = fs?.convergence;
    if (conv && typeof conv.cycle === "number") {
      const entry = cycles.get(conv.cycle) ?? { cycle: conv.cycle, events: [] };
      entry.expected = typeof conv.expectedRows === "number" ? conv.expectedRows : null;
      entry.actual = typeof conv.actualRows === "number" ? conv.actualRows : null;
      entry.diverged = true;
      cycles.set(conv.cycle, entry);
    }
  }
  if (env.CONVERGENCE_TEST_OUTCOME === "failure" && !raw?.failureSummary?.convergence) {
    throw new Error("Failed chaos test has no measured convergence artifact; refusing to report a passing run");
  }
  if (env.CONVERGENCE_TEST_OUTCOME === "success") {
    cycles.clear();
    raw = null;
  }
  if (cycles.size === 0 && env.CONVERGENCE_TEST_OUTCOME === "success") {
    const n = Number(env.E2E_CHAOS_CYCLES || 0);
    for (let i = 1; i <= n; i++) cycles.set(i, { cycle: i, diverged: false });
  }
  if (cycles.size === 0) throw new Error("No measured cycles or confirmed passing test outcome");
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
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
  if (!res.ok) throw new Error(`Convergence upload failed (${res.status})`);
  console.log("Convergence results uploaded successfully");
}
