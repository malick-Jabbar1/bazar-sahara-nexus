import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page, BrowserContext } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD } from "./helpers";
import { rowCount, headerCounts, expectSupplierConvergence } from "./supplierMetrics";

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
 */

const CYCLES = Number(process.env.E2E_CHAOS_CYCLES) || 4;
const ADDS_PER_CYCLE = Number(process.env.E2E_CHAOS_ADDS_PER_CYCLE) || 2;

test.describe.configure({ retries: 3, timeout: 60_000 + CYCLES * 60_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });

async function addSupplier(page: Page, name: string, stamp: string) {
  await page.getByRole("button", { name: /add supplier/i }).first().click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/^name/i).fill(name);
  await dlg.getByLabel(/email/i).fill(`chaos+${stamp}@example.com`);
  await dlg.getByLabel(/phone/i).fill("+923009998888");
  await dlg.getByLabel(/address/i).fill("Chaos test");
  await dlg.getByLabel(/country/i).fill("Pakistan");
  await dlg.getByRole("button", { name: /save|create|add/i }).last().click();
  await expect(dlg).toBeHidden();
}

async function severRealtime(ctx: BrowserContext, page: Page) {
  await ctx.route(/realtime\/v1\/websocket/i, (r) => r.abort());
  await ctx.route(/\/rest\/v1\/suppliers/i, (r) => r.abort());
  await page.evaluate(() => {
    // @ts-expect-error - app may not expose __sockets
    (window as any).__sockets?.forEach?.((s: WebSocket) => s.close());
  });
}

async function restoreRealtime(ctx: BrowserContext, page: Page) {
  await ctx.unroute(/realtime\/v1\/websocket/i);
  await ctx.unroute(/\/rest\/v1\/suppliers/i);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
}

test("POS chaos: rapid disconnect/reconnect cycles all converge supplier + dashboard figures", async () => {
  const browser = await chromium.launch();
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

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

    let totalAdded = 0;

    for (let cycle = 1; cycle <= CYCLES; cycle++) {
      await severRealtime(ctxB, pageB);

      for (let i = 0; i < ADDS_PER_CYCLE; i++) {
        const stamp = `${Date.now().toString().slice(-6)}c${cycle}i${i}`;
        await addSupplier(pageA, `Chaos ${cycle}-${i} ${stamp}`, stamp);
        totalAdded++;
      }

      await pageB.waitForTimeout(400);
      await restoreRealtime(ctxB, pageB);

      await expectSupplierConvergence(
        pageB,
        { rows: baselineRows + totalAdded, headerTotal: baselineHeader + totalAdded },
        { message: `cycle ${cycle}` },
      );
    }
  } finally {
    await ctxA.close();
    await ctxB.close();
    await browser.close();
  }
});
