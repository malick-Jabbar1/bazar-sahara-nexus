#!/usr/bin/env node
/**
 * Reads one or more `failure-summary.json` files produced by the
 * captureArtifacts fixture and prints the key convergence metrics plus
 * direct paths to the associated trace.zip, network.har, and
 * screenshots.
 *
 * Usage:
 *   node scripts/print-failure-summary.mjs                        # scans test-results/**
 *   node scripts/print-failure-summary.mjs path/to/failure-summary.json [...more]
 *   node scripts/print-failure-summary.mjs --github               # emit ::error:: annotations
 *
 * Exit code is 0 even when failures are found — this script is a
 * reporter, not a gate. CI can flip that with `--fail-on-any`.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

const args = process.argv.slice(2);
const useGithub = args.includes("--github") || process.env.GITHUB_ACTIONS === "true";
const failOnAny = args.includes("--fail-on-any");
const paths = args.filter((a) => !a.startsWith("--"));

async function walk(dir, out = []) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return out; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.isFile() && e.name === "failure-summary.json") out.push(p);
  }
  return out;
}

async function resolveInputs() {
  if (paths.length === 0) return walk(resolve("test-results"));
  const out = [];
  for (const p of paths) {
    const st = await stat(p).catch(() => null);
    if (!st) continue;
    if (st.isDirectory()) await walk(p, out);
    else out.push(p);
  }
  return out;
}

function pad(s, n) { return String(s).padEnd(n); }

function printSummary(summary, jsonPath) {
  const dir = dirname(jsonPath);
  const rel = (f) => (f ? relative(process.cwd(), join(dir, f)) : "—");
  const c = summary.convergence;
  const a = summary.artifacts ?? {};
  console.log("");
  console.log("═".repeat(78));
  console.log(`✗ ${summary.testTitle}`);
  console.log(`  spec:    ${summary.specFile}`);
  console.log(`  run:     ${summary.runCorrelationId}  attempt=${summary.attempt}  status=${summary.status}`);
  if (c) {
    const rowsDelta = c.actualRows - c.expectedRows;
    const headerDelta = c.actualHeaderTotal - c.expectedHeaderTotal;
    console.log(`  cycle:   ${c.cycle ?? "—"}   message: ${c.message || "—"}`);
    console.log(`  ${pad("metric", 22)} ${pad("expected", 10)} ${pad("actual", 10)} delta`);
    console.log(`  ${pad("supplier rows", 22)} ${pad(c.expectedRows, 10)} ${pad(c.actualRows, 10)} ${rowsDelta >= 0 ? "+" : ""}${rowsDelta}`);
    console.log(`  ${pad("header total", 22)} ${pad(c.expectedHeaderTotal, 10)} ${pad(c.actualHeaderTotal, 10)} ${headerDelta >= 0 ? "+" : ""}${headerDelta}`);
  } else {
    console.log("  (no convergence metrics captured for this failure)");
  }
  console.log("  artifacts:");
  console.log(`    trace       → ${rel(a.trace)}`);
  console.log(`    network HAR → ${rel(a.har)}`);
  console.log(`    timeline    → ${rel(a.timeline)}`);
  console.log(`    console     → ${rel(a.console)}`);
  console.log(`    websocket   → ${rel(a.websocket)}`);
  console.log(`    cycle-events→ ${rel(a.cycleEvents)}`);
  console.log(`    summary.html→ ${rel(a.summaryHtml)}`);
  const shots = Array.isArray(a.screenshots) ? a.screenshots : [];
  if (shots.length) {
    console.log("    screenshots:");
    for (const s of shots) console.log(`      - ${rel(s)}`);
  }

  if (useGithub) {
    const specFile = summary.specFile || "";
    const title = summary.testTitle || "test";
    if (c) {
      const msg = `${title} — convergence failed (cycle=${c.cycle ?? "n/a"}): rows expected=${c.expectedRows} actual=${c.actualRows}, header expected=${c.expectedHeaderTotal} actual=${c.actualHeaderTotal}`;
      console.log(`::error file=${specFile},title=E2E convergence failure::${msg}`);
    } else {
      console.log(`::error file=${specFile},title=E2E failure::${title} (status=${summary.status})`);
    }
  }
}

const files = await resolveInputs();
if (files.length === 0) {
  console.log("No failure-summary.json files found.");
  process.exit(0);
}
console.log(`Found ${files.length} failure summary file(s).`);
for (const f of files) {
  try {
    const body = await readFile(f, "utf8");
    printSummary(JSON.parse(body), f);
  } catch (e) {
    console.error(`Could not read ${f}: ${e.message}`);
  }
}
if (failOnAny && files.length > 0) process.exit(1);
