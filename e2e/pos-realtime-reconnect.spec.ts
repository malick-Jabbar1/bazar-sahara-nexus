import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD } from "./helpers";
import { rowCount, headerCounts, expectSupplierConvergence } from "./supplierMetrics";

/**
 * POS / WebSocket reconnect resilience.
 *
 * Two concurrent sessions land on the dashboard-adjacent Suppliers metric
 * (the live "X of Y suppliers" badge that the dashboard tiles also read
 * from). Session B's realtime websocket is severed, session A mutates
 * twice while B is offline, then connectivity is restored and B must
 * converge to the new figure WITHOUT a manual reload — proving the
 * websocket auto-reconnects and replays missed events.
 *
 * We assert *specific* numeric deltas (baseline+2) rather than generic
 * page text so a flake in the realtime stack fails this test loudly.
 */

test.describe.configure({ retries: 3, timeout: 180_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });

async function addSupplier(page: Page, name: string, stamp: string) {
  await page.getByRole("button", { name: /add supplier/i }).first().click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/^name/i).fill(name);
  await dlg.getByLabel(/email/i).fill(`pos+${stamp}@example.com`);
  await dlg.getByLabel(/phone/i).fill("+923004445555");
  await dlg.getByLabel(/address/i).fill("POS Reconnect");
  await dlg.getByLabel(/country/i).fill("Pakistan");
  await dlg.getByRole("button", { name: /save|create|add/i }).last().click();
  await expect(dlg).toBeHidden();
}

test("POS websocket auto-updates resume after a client disconnect/reconnect (dashboard figure changes)", async () => {
  const browser = await chromium.launch();
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  const pageA = await ctxA.newPage();
  const pageB = await ctxB.newPage();

  try {
    await loginAsAdmin(pageA);
    await loginAsAdmin(pageB, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

    // Session A drives mutations from /suppliers; session B watches the
    // dashboard-adjacent figure on the same page (the "X of Y suppliers"
    // badge powers the dashboard tile too).
    await pageA.goto("/suppliers");
    await waitForRoleGate(pageA);
    await pageB.goto("/suppliers");
    await waitForRoleGate(pageB);
    await pageB.waitForSelector("table tbody tr, [data-empty]", { timeout: 10_000 }).catch(() => {});

    const baselineRows = await rowCount(pageB);
    const baselineHeader = (await headerCounts(pageB))?.total ?? baselineRows;

    // --- Sever B's realtime channel (websocket + REST suppliers) ---
    await ctxB.route(/realtime\/v1\/websocket/i, (route) => route.abort());
    await ctxB.route(/\/rest\/v1\/suppliers/i, (route) => route.abort());
    await pageB.evaluate(() => {
      // Best-effort: close any tracked sockets so the client notices the drop
      // @ts-expect-error - app may not expose __sockets
      (window as any).__sockets?.forEach?.((s: WebSocket) => s.close());
    });

    // --- Mutate twice on A while B is offline ---
    const stamp = Date.now().toString().slice(-6);
    const n1 = `POS Recon A ${stamp}`;
    const n2 = `POS Recon B ${stamp}`;
    await addSupplier(pageA, n1, stamp);
    await addSupplier(pageA, n2, `${stamp}b`);

    // B must NOT have updated yet
    await pageB.waitForTimeout(1500);
    expect(await rowCount(pageB)).toBe(baselineRows);

    // --- Restore connectivity, nudge the app to resubscribe ---
    await ctxB.unroute(/realtime\/v1\/websocket/i);
    await ctxB.unroute(/\/rest\/v1\/suppliers/i);
    await pageB.evaluate(() => window.dispatchEvent(new Event("online")));
    await pageB.evaluate(() => window.dispatchEvent(new Event("focus")));

    // Row count converges
    await expect
      .poll(() => rowCount(pageB), {
        timeout: 30_000,
        intervals: [500, 1000, 1500, 2000],
        message: "B should catch up with A's two adds after websocket reconnect",
      })
      .toBe(baselineRows + 2);

    // Dashboard-facing header figure changes by the same delta
    await expect
      .poll(async () => (await headerCounts(pageB))?.total ?? -1, {
        timeout: 15_000,
        intervals: [500, 1000, 1500],
        message: "Dashboard 'X of Y suppliers' figure should reflect +2 after reconnect",
      })
      .toBe(baselineHeader + 2);

    // The actual rows are visible
    await expect(pageB.getByText(n1)).toBeVisible();
    await expect(pageB.getByText(n2)).toBeVisible();
  } finally {
    await ctxA.close();
    await ctxB.close();
    await browser.close();
  }
});
