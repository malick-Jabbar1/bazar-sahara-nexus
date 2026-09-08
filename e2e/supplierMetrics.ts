import { Page, expect, test } from "@playwright/test";
import { join } from "node:path";
import {
  getCurrentCycle,
  parseScreenshotViewports,
  recordConvergenceFailure,
  RUN_CORRELATION_ID,
} from "./fixtures/runContext";

/**
 * Single source of truth for reading supplier metrics off the UI.
 * Used by axe / realtime / visual / dashboard-count / reconnect specs
 * so a selector change only updates one place.
 *
 * Notes:
 * - The table is hidden at mobile breakpoints (replaced by `.md:hidden` cards),
 *   so `rowCount` falls back to counting visible supplier card containers.
 * - `activeBadgeCount` matches the small "Active" pill rendered per row/card.
 * - `headerBadgeCount` reads the "X of Y suppliers" badge in the page header
 *   (the value most realtime/dashboard specs care about).
 */

const TABLE_ROW = "table tbody tr";
const MOBILE_CARD = '[data-testid="supplier-card"], .md\\:hidden [role="article"]';
const ACTIVE_PILL = /^Active$/;
const HEADER_BADGE = /(\d+)\s+of\s+(\d+)\s+suppliers/i;

export async function rowCount(page: Page): Promise<number> {
  const tableRows = await page.locator(TABLE_ROW).count();
  if (tableRows > 0) return tableRows;
  return page.locator(MOBILE_CARD).count();
}

export async function activeBadgeCount(page: Page): Promise<number> {
  // The page renders a desktop table AND a mobile card list; only one is
  // visible at a time, so count visible pills to avoid double counting.
  const pills = page.getByText(ACTIVE_PILL);
  const total = await pills.count();
  let visible = 0;
  for (let i = 0; i < total; i++) {
    if (await pills.nth(i).isVisible()) visible++;
  }
  return visible;
}

/**
 * Reads the "showing X of Y suppliers" badge. Returns {visible, total} or null
 * if the badge isn't rendered yet (e.g. RoleGate still resolving).
 */
export async function headerCounts(
  page: Page,
): Promise<{ visible: number; total: number } | null> {
  const el = page.getByText(HEADER_BADGE).first();
  if ((await el.count()) === 0) return null;
  const text = (await el.textContent()) ?? "";
  const m = text.match(HEADER_BADGE);
  if (!m) return null;
  return { visible: Number(m[1]), total: Number(m[2]) };
}

/**
 * Polls until `rowCount(page)` equals `expected`. Centralised so we don't
 * sprinkle bespoke `expect.poll` blocks with subtly different timeouts.
 */
export async function expectRowCount(
  page: Page,
  expected: number,
  opts: { timeout?: number; message?: string } = {},
) {
  await expect
    .poll(() => rowCount(page), {
      timeout: opts.timeout ?? 15_000,
      intervals: [250, 500, 1000, 1500],
      message: opts.message ?? `expected ${expected} supplier rows`,
    })
    .toBe(expected);
}

export async function expectHeaderTotal(
  page: Page,
  expected: number,
  opts: { timeout?: number; message?: string } = {},
) {
  await expect
    .poll(async () => (await headerCounts(page))?.total ?? -1, {
      timeout: opts.timeout ?? 15_000,
      intervals: [250, 500, 1000, 1500],
      message: opts.message ?? `expected header total of ${expected} suppliers`,
    })
    .toBe(expected);
}

/**
 * Convergence helper used by realtime / chaos / visual / axe specs:
 * waits until BOTH the table row count AND the dashboard-facing
 * "X of Y suppliers" header total reach the expected values.
 *
 * Polling cadence and total timeout are configurable via env vars so
 * slower CI networking can be tuned without editing each spec:
 *
 *   E2E_CONVERGE_TIMEOUT_MS   default 30000
 *   E2E_HEADER_TIMEOUT_MS     default 15000
 *   E2E_CONVERGE_INTERVALS    comma-separated ms, default "500,1000,1500,2000"
 */
function parseIntervals(raw: string | undefined, fallback: number[]): number[] {
  if (!raw) return fallback;
  const parts = raw
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  return parts.length ? parts : fallback;
}

export interface ConvergenceOpts {
  rowTimeout?: number;
  headerTimeout?: number;
  intervals?: number[];
  message?: string;
}

/**
 * On convergence failure, capture a full-page screenshot AND force a
 * `trace.zip` export next to it so a reviewer can inspect the exact
 * UI state alongside the HAR / websocket / timeline artifacts. The
 * screenshot filename (`converge-failure.png`) is what the fixture's
 * `summary.html` links to.
 */
async function captureConvergenceSnapshot(page: Page, tag: string) {
  try {
    const info = test.info();
    const suffix = `${RUN_CORRELATION_ID}__attempt-${info.retry}`;

    // Per-viewport screenshots. Set of viewports is env-driven so CI
    // can trim the artifact size without a code change:
    //   E2E_SCREENSHOT_VIEWPORTS=mobile,desktop
    //   E2E_SCREENSHOT_VIEWPORTS=none   # skip extra viewport captures
    const originalViewport = page.viewportSize();
    const viewports = parseScreenshotViewports();
    if (viewports.length === 0) {
      const png = join(info.outputDir, "converge-failure.png");
      await page.screenshot({ path: png, fullPage: true }).catch(() => {});
      await info.attach(`converge-failure__${suffix}${tag ? `__${tag}` : ""}.png`, {
        path: png,
        contentType: "image/png",
      }).catch(() => {});
    } else {
      for (const vp of viewports) {
        try {
          await page.setViewportSize({ width: vp.width, height: vp.height });
          await page.waitForTimeout(150);
          const png = join(info.outputDir, `converge-failure-${vp.name}.png`);
          await page.screenshot({ path: png, fullPage: true }).catch(() => {});
          await info.attach(
            `converge-failure-${vp.name}__${suffix}${tag ? `__${tag}` : ""}.png`,
            { path: png, contentType: "image/png" },
          ).catch(() => {});
        } catch {
          /* best-effort */
        }
      }
      if (originalViewport) {
        await page.setViewportSize(originalViewport).catch(() => {});
      }
    }

    // Force a trace export so it lands as `trace.zip` in the test's
    // output dir even if the project-level trace mode is "retain-on-failure"
    // (which only writes on final retry).
    const traceZip = join(info.outputDir, "trace.zip");
    await page.context().tracing.stop({ path: traceZip }).catch(() => {});
    await info.attach("trace.zip", { path: traceZip, contentType: "application/zip" }).catch(() => {});
    await page.context().tracing.start({ screenshots: true, snapshots: true }).catch(() => {});
  } catch {
    /* noop */
  }
}

export async function expectSupplierConvergence(
  page: Page,
  expected: { rows: number; headerTotal: number },
  opts: ConvergenceOpts = {},
) {
  const rowTimeout =
    opts.rowTimeout ?? (Number(process.env.E2E_CONVERGE_TIMEOUT_MS) || 30_000);
  const headerTimeout =
    opts.headerTimeout ?? (Number(process.env.E2E_HEADER_TIMEOUT_MS) || 15_000);
  const intervals = opts.intervals
    ?? parseIntervals(process.env.E2E_CONVERGE_INTERVALS, [500, 1000, 1500, 2000]);
  const tag = opts.message ? `${opts.message}: ` : "";

  try {
    await expect
      .poll(() => rowCount(page), {
        timeout: rowTimeout,
        intervals,
        message: `${tag}supplier row count should converge to ${expected.rows}`,
      })
      .toBe(expected.rows);

    await expect
      .poll(async () => (await headerCounts(page))?.total ?? -1, {
        timeout: headerTimeout,
        intervals,
        message: `${tag}dashboard header total should converge to ${expected.headerTotal}`,
      })
      .toBe(expected.headerTotal);
  } catch (err) {
    // Record what we observed at the moment of failure so the
    // captureArtifacts fixture can persist it into failure-summary.json.
    try {
      const info = test.info();
      const actualRows = await rowCount(page).catch(() => -1);
      const actualHeaderTotal = (await headerCounts(page).catch(() => null))?.total ?? -1;
      recordConvergenceFailure(info.testId, {
        expectedRows: expected.rows,
        expectedHeaderTotal: expected.headerTotal,
        actualRows,
        actualHeaderTotal,
        cycle: getCurrentCycle(),
        message: opts.message ?? "",
        timestamp: new Date().toISOString(),
      });
    } catch { /* noop */ }
    await captureConvergenceSnapshot(page, opts.message ?? "");
    throw err;
  }
}

