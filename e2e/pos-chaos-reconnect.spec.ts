import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page, BrowserContext } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD } from "./helpers";
import { rowCount, headerCounts, expectSupplierConvergence } from "./supplierMetrics";
import { setCurrentCycle, cycleTag } from "./fixtures/runContext";

/**
 * POS chaos test — rapidly toggles the realtime websocket and REST
 * suppliers route on session B several times while session A keeps
 * mutating. After each cycle B must converge to the correct figure
 * (baseline + total mutations so far). This is the realtime stack's
 * "soak under disruption" check.
 *
 * Tunable via env vars for slower CI networking:
 *   E2E_CHAOS_CYCLES          default 4
 *   E2E_CHAOS_ADDS_PER_CYCLE  default 2
 *   E2E_CONVERGE_TIMEOUT_MS   default 30000  (row convergence)
 *   E2E_HEADER_TIMEOUT_MS     default 15000  (dashboard header convergence)
 *   E2E_CONVERGE_INTERVALS    default "500,1000,1500,2000"
 *
 * Fault injection (for exercising the failure-artifact pipeline itself):
 *   E2E_CHAOS_FORCE_DIVERGENCE=<cycle>  keep session B's suppliers REST route
 *                                       severed through that cycle's restore
 *                                       step, so B genuinely cannot converge
 *                                       and the spec fails on real divergence.
 */

const CYCLES = Number(process.env.E2E_CHAOS_CYCLES) || 4;
const ADDS_PER_CYCLE = Number(process.env.E2E_CHAOS_ADDS_PER_CYCLE) || 2;
const FORCE_DIVERGENCE_CYCLE = Number(process.env.E2E_CHAOS_FORCE_DIVERGENCE) || 0;

test.describe.configure({ retries: FORCE_DIVERGENCE_CYCLE ? 0 : 3, timeout: 60_000 + CYCLES * 60_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });

async function addSupplier(page: Page, name: string, stamp: string) {
  await page.getByRole("button", { name: /add supplier/i }).first().click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/^name/i).fill(name);
  await dlg.getByLabel(/email/i).fill(`chaos+${stamp}@example.com`);
  await dlg.getByLabel(/phone/i).fill("+923009998888");
  // Address is optional in the supplier dialog and is not always rendered.
  const address = dlg.getByLabel(/address/i);
  if (await address.count()) await address.first().fill("Chaos test");
  await dlg.getByLabel(/country/i).fill("Pakistan");

  await dlg.getByRole("button", { name: /save|create|add/i }).last().click();
  await expect(dlg).toBeHidden();
}

async function severRealtime(ctx: BrowserContext, page: Page) {
  // context.route() cannot intercept WebSocket handshakes, so realtime traffic
  // survives a pure route-abort. setOffline is what actually severs the socket.
  await ctx.setOffline(true);
  await ctx.route(/\/rest\/v1\/suppliers/i, (r) => r.abort());
  await page.evaluate(() => {
    // @ts-expect-error - app may not expose __sockets
    (window as any).__sockets?.forEach?.((s: WebSocket) => s.close());
  });
}

async function restoreRealtime(
  ctx: BrowserContext,
  page: Page,
  opts: { keepRestSevered?: boolean; keepSocketSevered?: boolean } = {},
) {
  if (!opts.keepSocketSevered) await ctx.setOffline(false);
  if (!opts.keepRestSevered) await ctx.unroute(/\/rest\/v1\/suppliers/i);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

test("POS chaos: rapid disconnect/reconnect cycles all converge supplier + dashboard figures", async ({ timelineLog }, testInfo) => {
  const browser = await chromium.launch();
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  // --- Plain-text timeline of chaos events. Written on failure only. ---
  const timeline: string[] = [];
  const t0 = Date.now();
  const tstamp = () => `+${String(Date.now() - t0).padStart(6, " ")}ms`;
  const log = (msg: string) => {
    timeline.push(`[${tstamp()}] ${msg}`);
    // Mirror into the shared timeline (with a CYCLE=<n> tag) so
    // failure-summary.json / cycle-events.json / summary.html's cycle
    // selector see the chaos events too.
    timelineLog.push(`[${new Date().toISOString()}]${cycleTag()} CHAOS ${msg}`);
  };
  let firstFailingCycle: number | null = null;

  // Surface WS events from session B into the timeline (in addition to the
  // fixture-level websocket.log so cycle boundaries are legible in one file).
  pageB.on("websocket", (ws) => {
    log(`B WS-OPEN ${ws.url()}`);
    ws.on("close", () => log(`B WS-CLOSE ${ws.url()}`));
  });

  try {
    await loginAsAdmin(pageA);
    await loginAsAdmin(pageB, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    await pageA.goto("/suppliers");
    await waitForRoleGate(pageA);
    await pageB.goto("/suppliers");
    await waitForRoleGate(pageB);
    await pageB.waitForSelector("table tbody tr, [data-empty]", { timeout: 10_000 }).catch(() => {});

    const baselineRows = await rowCount(pageB);
    const baselineHeader = (await headerCounts(pageB))?.total ?? baselineRows;
    log(`baseline rows=${baselineRows} header=${baselineHeader}`);

    let totalAdded = 0;

    for (let cycle = 1; cycle <= CYCLES; cycle++) {
      setCurrentCycle(cycle);
      log(`cycle ${cycle}/${CYCLES} — sever realtime on B`);
      await severRealtime(ctxB, pageB);

      for (let i = 0; i < ADDS_PER_CYCLE; i++) {
        const stamp = `${Date.now().toString().slice(-6)}c${cycle}i${i}`;
        await addSupplier(pageA, `Chaos ${cycle}-${i} ${stamp}`, stamp);
        totalAdded++;
        log(`cycle ${cycle} — A added supplier #${totalAdded}`);
      }

      await pageB.waitForTimeout(400);
      log(`cycle ${cycle} — B rows while severed = ${await rowCount(pageB).catch(() => -1)}`);
      const keepRestSevered = FORCE_DIVERGENCE_CYCLE === cycle;
      log(
        keepRestSevered
          ? `cycle ${cycle} — restore realtime on B (FAULT INJECTED: suppliers REST + realtime socket stay severed)`
          : `cycle ${cycle} — restore realtime on B`,
      );
      await restoreRealtime(ctxB, pageB, { keepRestSevered, keepSocketSevered: keepRestSevered });

      try {
        await expectSupplierConvergence(
          pageB,
          { rows: baselineRows + totalAdded, headerTotal: baselineHeader + totalAdded },
          { message: `cycle ${cycle}` },
        );
        log(`cycle ${cycle} — converged rows=${baselineRows + totalAdded} header=${baselineHeader + totalAdded}`);
      } catch (err) {
        firstFailingCycle = cycle;
        const rowsNow = await rowCount(pageB).catch(() => -1);
        const headerNow = (await headerCounts(pageB).catch(() => null))?.total ?? -1;
        log(
          `cycle ${cycle} — FAILED convergence: expected rows=${baselineRows + totalAdded} header=${baselineHeader + totalAdded}; got rows=${rowsNow} header=${headerNow}`,
        );
        throw err;
      }
    }
  } finally {
    // On failure: capture desktop/tablet/mobile screenshots of session B
    // (Suppliers table + dashboard header) using the same *-actual.png
    // naming convention as the visual regression suite so the CI
    // "visual-diffs" artifact picks them up automatically.
    // testInfo.status is not final inside the test body, so also treat a
    // recorded convergence failure as "capture the artifacts".
    if (testInfo.status !== "passed" || firstFailingCycle !== null || testInfo.errors.length > 0) {
      const { mkdir, writeFile } = await import("node:fs/promises");
      const { join } = await import("node:path");
      await mkdir(testInfo.outputDir, { recursive: true });

      const timelinePath = join(testInfo.outputDir, "chaos-timeline.txt");
      const header = firstFailingCycle
        ? `# POS chaos timeline — first failing cycle: ${firstFailingCycle}\n`
        : `# POS chaos timeline\n`;
      await writeFile(timelinePath, header + timeline.join("\n"), "utf8");
      await testInfo.attach("chaos-timeline.txt", {
        path: timelinePath,
        contentType: "text/plain",
      });

      const { parseScreenshotViewports } = await import("./fixtures/runContext");
      const envViewports = parseScreenshotViewports();
      const viewports = envViewports.length
        ? envViewports
        : ([
            { name: "desktop", width: 1280, height: 800 },
            { name: "tablet", width: 820, height: 1180 },
            { name: "mobile", width: 390, height: 844 },
          ] as const);
      for (const vp of viewports) {
        try {
          await pageB.setViewportSize({ width: vp.width, height: vp.height });
          await pageB.waitForTimeout(150);
          const path = join(testInfo.outputDir, `chaos-suppliers-${vp.name}-actual.png`);
          await pageB.screenshot({ path, fullPage: false });
          await testInfo.attach(`chaos-suppliers-${vp.name}-actual.png`, {
            path,
            contentType: "image/png",
          });
        } catch {
          /* best-effort */
        }
      }
    }

    setCurrentCycle(null);
    await ctxA.close();
    await ctxB.close();
    await browser.close();
  }
});

