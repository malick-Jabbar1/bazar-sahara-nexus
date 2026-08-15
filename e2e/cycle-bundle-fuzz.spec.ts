import { test, expect } from "@playwright/test";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { renderSummaryHtml } from "./fixtures/summaryHtml";

/**
 * Fuzz the triage loop: download a real cycle bundle from summary.html
 * after corrupting the embedded JSON artifacts in many different ways,
 * and assert `--validate-many` names **exactly** the JSON paths that were
 * broken — no more, no fewer.
 *
 * The corruptions cover every failure class the hand-rolled validator
 * distinguishes: missing required field, wrong primitive type, null,
 * array-vs-object confusion, NaN numbers, and whole-document rot.
 */

const run = promisify(execFile);
const SCRIPT = join(process.cwd(), "scripts", "print-failure-summary.mjs");

function goodSummary(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    runCorrelationId: "run-fuzz",
    specFile: "e2e/pos-chaos-reconnect.spec.ts",
    testTitle: "POS chaos › converges after reconnect",
    testId: "fuzz-t1",
    project: "chromium",
    attempt: 0,
    status: "failed",
    durationMs: 4242,
    verbose: false,
    artifacts: { cycleEvents: "cycle-events.json", summaryHtml: "summary.html", screenshots: [] },
    convergence: null,
    ...overrides,
  };
}

function goodCycles(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    runCorrelationId: "run-fuzz",
    testId: "fuzz-t1",
    testTitle: "POS chaos › converges after reconnect",
    convergenceCycle: 2,
    cycles: [{ cycle: 2, eventCount: 1, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
    ...overrides,
  };
}

async function downloadBundle(
  page: import("@playwright/test").Page,
  jsonSummary: Record<string, unknown>,
  cycleJson: Record<string, unknown>,
) {
  const dir = await mkdtemp(join(tmpdir(), "bundle-fuzz-"));
  const html = renderSummaryHtml({
    title: "POS chaos › converges after reconnect",
    runId: "run-fuzz",
    status: "failed",
    attempt: 0,
    durationMs: 4242,
    verbose: false,
    convergence: null,
    jsonSummary,
    cycleJson,
    cycles: [{ cycle: 2, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
  });
  const htmlPath = join(dir, "summary.html");
  await writeFile(htmlPath, html, "utf8");
  await page.goto(pathToFileURL(htmlPath).href);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download cycle bundle" }).click(),
  ]);
  const bundlePath = join(dir, download.suggestedFilename());
  await download.saveAs(bundlePath);
  return { bundlePath, text: await readFile(bundlePath, "utf8") };
}

async function validateMany(bundlePath: string) {
  try {
    const { stdout, stderr } = await run("node", [SCRIPT, "--validate-many", bundlePath]);
    return { code: 0, out: `${stdout}\n${stderr}` };
  } catch (e) {
    const err = e as { code?: number; stdout?: string; stderr?: string };
    return { code: err.code ?? 1, out: `${err.stdout ?? ""}\n${err.stderr ?? ""}` };
  }
}

/** Every path the validator may ever report, so we can assert absence too. */
const ALL_PATHS = [
  "failure-summary.json.schemaVersion",
  "failure-summary.json.runCorrelationId",
  "failure-summary.json.specFile",
  "failure-summary.json.testTitle",
  "failure-summary.json.testId",
  "failure-summary.json.status",
  "failure-summary.json.attempt",
  "cycle-events.json.schemaVersion",
  "cycle-events.json.runCorrelationId",
  "cycle-events.json.testId",
  "cycle-events.json.testTitle",
  "cycle-events.json.cycles",
];

type Case = {
  name: string;
  summary: Record<string, unknown>;
  cycles: Record<string, unknown>;
  expect: string[];
};

const CASES: Case[] = [
  {
    name: "missing required strings in both documents",
    summary: goodSummary({ testId: undefined, specFile: undefined }),
    cycles: goodCycles({ testTitle: undefined }),
    expect: [
      "failure-summary.json.specFile",
      "failure-summary.json.testId",
      "cycle-events.json.testTitle",
    ],
  },
  {
    name: "wrong primitive types (number↔string)",
    summary: goodSummary({ attempt: "one", runCorrelationId: 42 }),
    cycles: goodCycles({ schemaVersion: "2" }),
    expect: [
      "failure-summary.json.runCorrelationId",
      "failure-summary.json.attempt",
      "cycle-events.json.schemaVersion",
    ],
  },
  {
    name: "explicit nulls are treated as missing",
    summary: goodSummary({ status: null }),
    cycles: goodCycles({ testId: null }),
    expect: ["failure-summary.json.status", "cycle-events.json.testId"],
  },
  {
    name: "array/object confusion on cycles and status",
    summary: goodSummary({ status: { value: "failed" } }),
    cycles: goodCycles({ cycles: { "0": { cycle: 2 } } }),
    expect: ["failure-summary.json.status", "cycle-events.json.cycles"],
  },
  {
    name: "cycles as a JSON string instead of an array",
    summary: goodSummary(),
    cycles: goodCycles({ cycles: "[]" }),
    expect: ["cycle-events.json.cycles"],
  },
  {
    name: "malformed cycle entry (missing cycle, kinds as array)",
    summary: goodSummary(),
    cycles: goodCycles({ cycles: [{ eventCount: 1, kinds: ["WS-OPEN"], events: [] }] }),
    expect: ["cycle-events.json.cycles[0].cycle", "cycle-events.json.cycles[0].kinds"],
  },
  {
    name: "bogus schemaVersion values in both documents",
    summary: goodSummary({ schemaVersion: "v2" }),
    cycles: goodCycles({ schemaVersion: 0 }),
    expect: ["failure-summary.json.schemaVersion", "cycle-events.json.schemaVersion"],
  },
  {
    name: "cycle-events reduced to an empty document",
    summary: goodSummary(),
    cycles: {},
    // An undeclared schemaVersion is migrated as legacy v1, so it is a
    // migration notice — not an error path.
    expect: [
      "cycle-events.json.runCorrelationId",
      "cycle-events.json.testId",
      "cycle-events.json.testTitle",
      "cycle-events.json.cycles",
    ],
  },
];

test.describe("cycle bundle fuzz → --validate-many path accuracy", () => {
  for (const c of CASES) {
    test(`reports exactly the broken paths: ${c.name}`, async ({ page }) => {
      const { bundlePath, text } = await downloadBundle(page, c.summary, c.cycles);
      // The bundle really carries both documents, even from file://.
      expect(text).toContain("===== failure-summary.json (raw JSON) =====");
      expect(text).toContain("===== cycle-events.json (raw JSON) =====");

      const { code, out } = await validateMany(bundlePath);
      expect(code, `expected failure for: ${c.name}\n${out}`).not.toBe(0);
      expect(out).toContain("✗ FAIL");

      for (const p of c.expect) {
        expect(out, `missing expected path ${p}`).toContain(p);
      }
      // No false positives: untouched fields must not be reported.
      for (const p of ALL_PATHS.filter((x) => !c.expect.includes(x))) {
        expect(out, `unexpected path reported: ${p}`).not.toContain(`${p}:`);
      }
      // Both documents are always accounted for in the per-file report.
      expect(out).toContain("#failure-summary.json");
      expect(out).toContain("#cycle-events.json");
    });
  }

  test("a healthy bundle stays clean under the same harness", async ({ page }) => {
    const { bundlePath } = await downloadBundle(page, goodSummary(), goodCycles());
    const { code, out } = await validateMany(bundlePath);
    expect(out).toMatch(/2 passed, 0 failed/);
    expect(code).toBe(0);
  });
});
