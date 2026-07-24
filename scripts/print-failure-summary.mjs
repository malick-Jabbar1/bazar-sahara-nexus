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
 *   node scripts/print-failure-summary.mjs --json                 # structured output on stdout
 *   node scripts/print-failure-summary.mjs --json --fail-on-any   # non-zero exit on failures
 *
 * `--json` prints a JSON document (never mixed with the human-readable
 * table) so CI steps can `jq` the failing cycle, deltas, and artifact
 * paths without re-parsing text. `--github` still emits annotations to
 * stdout and can be combined with `--json` — the JSON document is
 * printed first, annotations after.
 *
 * Exit code is 0 even when failures are found — this script is a
 * reporter, not a gate. CI can flip that with `--fail-on-any`.
 */
import { readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";

/**
 * Parse CLI args. Exported so the vitest suite can exercise the same
 * option parser without spawning a subprocess.
 */
export function parseArgs(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--")));
  return {
    useGithub: flags.has("--github") || process.env.GITHUB_ACTIONS === "true",
    jsonMode: flags.has("--json"),
    failOnAny: flags.has("--fail-on-any"),
    paths: argv.filter((a) => !a.startsWith("--")),
  };
}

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

async function resolveInputs(paths) {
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

/**
 * Compute expected/actual deltas and pick which metric diverged most.
 * Exported for unit tests: given a `convergence` block, the annotation
 * layer and the JSON output both derive from this so they can never
 * drift apart.
 */
export function computeDeltas(convergence) {
  if (!convergence) return null;
  const rowsDelta = convergence.actualRows - convergence.expectedRows;
  const headerDelta = convergence.actualHeaderTotal - convergence.expectedHeaderTotal;
  const rowsAbs = Math.abs(rowsDelta);
  const headerAbs = Math.abs(headerDelta);
  let worstMetric = "none";
  let worstDelta = 0;
  if (rowsAbs === 0 && headerAbs === 0) {
    worstMetric = "none";
  } else if (rowsAbs >= headerAbs) {
    worstMetric = "supplierRows";
    worstDelta = rowsDelta;
  } else {
    worstMetric = "headerTotal";
    worstDelta = headerDelta;
  }
  return { rowsDelta, headerDelta, worstMetric, worstDelta };
}

/**
 * Build the structured record consumed by `--json`. Kept pure so tests
 * can assert stable output shape without touching the filesystem.
 */
export function buildStructuredRecord(summary, jsonPath) {
  const dir = dirname(jsonPath);
  const rel = (f) => (f ? relative(process.cwd(), join(dir, f)) : null);
  const a = summary.artifacts ?? {};
  const c = summary.convergence ?? null;
  const deltas = computeDeltas(c);
  return {
    summaryPath: relative(process.cwd(), jsonPath),
    runCorrelationId: summary.runCorrelationId ?? null,
    specFile: summary.specFile ?? null,
    testTitle: summary.testTitle ?? null,
    testId: summary.testId ?? null,
    attempt: summary.attempt ?? null,
    status: summary.status ?? "unknown",
    failingCycle: c?.cycle ?? null,
    convergence: c,
    deltas,
    artifacts: {
      trace: rel(a.trace),
      har: rel(a.har),
      timeline: rel(a.timeline),
      console: rel(a.console),
      websocket: rel(a.websocket),
      cycleEvents: rel(a.cycleEvents),
      summaryHtml: rel(a.summaryHtml),
      screenshots: Array.isArray(a.screenshots) ? a.screenshots.map((s) => rel(s)) : [],
    },
  };
}

function printSummary(record, summary, useGithub) {
  const a = record.artifacts;
  const c = record.convergence;
  const d = record.deltas;
  const show = (v) => (v ?? "—");
  console.log("");
  console.log("═".repeat(78));
  console.log(`✗ ${record.testTitle}`);
  console.log(`  spec:    ${record.specFile}`);
  console.log(`  run:     ${record.runCorrelationId}  attempt=${record.attempt}  status=${record.status}`);
  if (c && d) {
    const sign = (n) => (n >= 0 ? `+${n}` : String(n));
    console.log(`  cycle:   ${c.cycle ?? "—"}   message: ${c.message || "—"}`);
    console.log(`  worst:   ${d.worstMetric} (${sign(d.worstDelta)})`);
    console.log(`  ${pad("metric", 22)} ${pad("expected", 10)} ${pad("actual", 10)} delta`);
    console.log(`  ${pad("supplier rows", 22)} ${pad(c.expectedRows, 10)} ${pad(c.actualRows, 10)} ${sign(d.rowsDelta)}`);
    console.log(`  ${pad("header total", 22)} ${pad(c.expectedHeaderTotal, 10)} ${pad(c.actualHeaderTotal, 10)} ${sign(d.headerDelta)}`);
  } else {
    console.log("  (no convergence metrics captured for this failure)");
  }
  console.log("  artifacts:");
  console.log(`    trace       → ${show(a.trace)}`);
  console.log(`    network HAR → ${show(a.har)}`);
  console.log(`    timeline    → ${show(a.timeline)}`);
  console.log(`    console     → ${show(a.console)}`);
  console.log(`    websocket   → ${show(a.websocket)}`);
  console.log(`    cycle-events→ ${show(a.cycleEvents)}`);
  console.log(`    summary.html→ ${show(a.summaryHtml)}`);
  if (a.screenshots.length) {
    console.log("    screenshots:");
    for (const s of a.screenshots) console.log(`      - ${s}`);
  }

  if (useGithub) {
    const specFile = record.specFile || "";
    const title = record.testTitle || "test";
    if (c && d) {
      const sign = (n) => (n >= 0 ? `+${n}` : String(n));
      const msg =
        `${title} — convergence failed (cycle=${c.cycle ?? "n/a"}): ` +
        `rows expected=${c.expectedRows} actual=${c.actualRows} delta=${sign(d.rowsDelta)}, ` +
        `header expected=${c.expectedHeaderTotal} actual=${c.actualHeaderTotal} delta=${sign(d.headerDelta)} ` +
        `[worst=${d.worstMetric} ${sign(d.worstDelta)}]`;
      console.log(`::error file=${specFile},title=E2E convergence failure::${msg}`);
    } else {
      console.log(`::error file=${specFile},title=E2E failure::${title} (status=${record.status})`);
    }
  }
}

async function loadRecord(f) {
  const body = await readFile(f, "utf8");
  const summary = JSON.parse(body);
  return { summary, record: buildStructuredRecord(summary, f) };
}

async function main() {
  const { useGithub, jsonMode, failOnAny, paths } = parseArgs(process.argv.slice(2));
  const files = await resolveInputs(paths);

  if (jsonMode) {
    const records = [];
    for (const f of files) {
      try { records.push((await loadRecord(f)).record); }
      catch (e) { records.push({ summaryPath: relative(process.cwd(), f), error: e.message }); }
    }
    // JSON always goes first on stdout so `jq` consumers don't have to
    // strip trailing GitHub annotations.
    process.stdout.write(JSON.stringify({ count: records.length, records }, null, 2) + "\n");
    if (useGithub) {
      for (const f of files) {
        try {
          const { summary, record } = await loadRecord(f);
          printSummaryAnnotationsOnly(record, summary);
        } catch { /* noop */ }
      }
    }
    if (failOnAny && files.length > 0) process.exit(1);
    return;
  }

  if (files.length === 0) {
    console.log("No failure-summary.json files found.");
    return;
  }
  console.log(`Found ${files.length} failure summary file(s).`);
  for (const f of files) {
    try {
      const { summary, record } = await loadRecord(f);
      printSummary(record, summary, useGithub);
    } catch (e) {
      console.error(`Could not read ${f}: ${e.message}`);
    }
  }
  if (failOnAny && files.length > 0) process.exit(1);
}

function printSummaryAnnotationsOnly(record) {
  const c = record.convergence;
  const d = record.deltas;
  const specFile = record.specFile || "";
  const title = record.testTitle || "test";
  if (c && d) {
    const sign = (n) => (n >= 0 ? `+${n}` : String(n));
    const msg =
      `${title} — convergence failed (cycle=${c.cycle ?? "n/a"}): ` +
      `rows expected=${c.expectedRows} actual=${c.actualRows} delta=${sign(d.rowsDelta)}, ` +
      `header expected=${c.expectedHeaderTotal} actual=${c.actualHeaderTotal} delta=${sign(d.headerDelta)} ` +
      `[worst=${d.worstMetric} ${sign(d.worstDelta)}]`;
    console.log(`::error file=${specFile},title=E2E convergence failure::${msg}`);
  } else {
    console.log(`::error file=${specFile},title=E2E failure::${title} (status=${record.status})`);
  }
}

// Only run main() when invoked as a CLI, so `import` from tests is
// side-effect free.
const isDirectRun = import.meta.url === `file://${process.argv[1]}`;
if (isDirectRun) {
  main().catch((e) => { console.error(e); process.exit(2); });
}
