#!/usr/bin/env node
/**
 * e2e:visual:rerun helper.
 *
 * Usage:
 *   node scripts/visual-rerun.mjs [pattern]
 *
 * - `pattern` is an optional Playwright test name pattern (e.g. "suppliers-*").
 *   Defaults to "suppliers-visual-regression" to preserve old behavior.
 * - Honors VIEWPORT env (desktop|tablet|mobile), default desktop.
 * - On failure, scans test-results/ for the first failing spec's
 *   *-expected.png / *-actual.png / *-diff.png triple and prints
 *   absolute paths so you can open them immediately.
 */
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const pattern = process.argv[2] || "suppliers-visual-regression";
const viewport = process.env.VIEWPORT || "desktop";

const result = spawnSync(
  "npx",
  ["playwright", "test", pattern, "--project=chromium", "--retries=2"],
  { stdio: "inherit", env: { ...process.env, PLAYWRIGHT_VIEWPORT: viewport } },
);

if (result.status === 0) {
  process.exit(0);
}

const root = resolve("test-results");
function walk(dir) {
  let out = [];
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e);
    let s;
    try {
      s = statSync(p);
    } catch {
      continue;
    }
    if (s.isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  }
  return out;
}

const files = walk(root);
const diffs = files.filter((f) => f.endsWith("-diff.png")).sort();
if (!diffs.length) {
  console.log("\n[visual-rerun] No -diff.png found under test-results/.");
  process.exit(result.status ?? 1);
}

const firstDiff = diffs[0];
const base = firstDiff.replace(/-diff\.png$/, "");
console.log("\n[visual-rerun] First failing spec artifacts:");
console.log(`  expected: ${base}-expected.png`);
console.log(`  actual:   ${base}-actual.png`);
console.log(`  diff:     ${firstDiff}`);
if (diffs.length > 1) {
  console.log(`\n  (${diffs.length - 1} more diff image(s) under ${root})`);
}
process.exit(result.status ?? 1);
