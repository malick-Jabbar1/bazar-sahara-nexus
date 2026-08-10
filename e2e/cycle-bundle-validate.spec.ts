import { test, expect } from "@playwright/test";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { renderSummaryHtml } from "./fixtures/captureArtifacts";

/**
 * End-to-end check of the triage loop:
 *   summary.html → "Download cycle bundle" → `--validate-many <bundle>.txt`
 *
 * The bundle embeds both JSON artifacts, so a single downloaded text file
 * must be validated as a unit: failure-summary.json AND cycle-events.json.
 * Both a healthy bundle and a bundle with broken JSON fields are covered.
 */

const run = promisify(execFile);
const SCRIPT = join(process.cwd(), "scripts", "print-failure-summary.mjs");

function goodSummary(overrides: Record<string, unknown> = {}) {
  return {
    schemaVersion: 2,
    runCorrelationId: "run-bundle-e2e",
    specFile: "e2e/pos-chaos-reconnect.spec.ts",
    testTitle: "POS chaos › converges after reconnect",
    testId: "bundle-t1",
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
    runCorrelationId: "run-bundle-e2e",
    testId: "bundle-t1",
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
  const dir = await mkdtemp(join(tmpdir(), "bundle-e2e-"));
  const html = renderSummaryHtml({
    title: "POS chaos › converges after reconnect",
    runId: "run-bundle-e2e",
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
  return { dir, bundlePath, text: await readFile(bundlePath, "utf8") };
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

test.describe("cycle bundle → --validate-many", () => {
  test("downloaded bundle carries both JSON docs and passes validation", async ({ page }) => {
    const { bundlePath, text } = await downloadBundle(page, goodSummary(), goodCycles());

    // The bundle format --validate-many parses: `===== TITLE =====` sections.
    expect(text).toContain("===== failure-summary.json (raw JSON) =====");
    expect(text).toContain("===== cycle-events.json (raw JSON) =====");

    const { code, out } = await validateMany(bundlePath);
    expect(out).toContain("#failure-summary.json");
    expect(out).toContain("#cycle-events.json");
    expect(out).toMatch(/2 passed, 0 failed/);
    expect(code).toBe(0);
  });

  test("bundle with broken JSON fields fails and names both documents", async ({ page }) => {
    const { bundlePath, text } = await downloadBundle(
      page,
      // testId dropped, attempt is a string → two failure-summary problems.
      goodSummary({ testId: undefined, attempt: "one" }),
      // cycles must be an array; testTitle is required at v2.
      goodCycles({ cycles: "nope", testTitle: undefined }),
    );
    expect(text).toContain("===== cycle-events.json (raw JSON) =====");

    const { code, out } = await validateMany(bundlePath);
    expect(code).not.toBe(0);
    expect(out).toContain("✗ FAIL");
    expect(out).toMatch(/failure-summary\.json\.testId: required string/);
    expect(out).toMatch(/failure-summary\.json\.attempt/);
    expect(out).toMatch(/cycle-events\.json\.cycles: expected array/);
    expect(out).toMatch(/cycle-events\.json\.testTitle: required string/);
    expect(out).toMatch(/0 passed, 2 failed/);
  });
});
