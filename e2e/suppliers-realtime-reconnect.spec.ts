import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD, fillIfPresent } from "./helpers";
import { rowCount, expectRowCount, expectSupplierConvergence, headerCounts } from "./supplierMetrics";

/**
 * Two-client realtime resilience test.
 *
 * Simulates a brief WebSocket disconnect on session B (by blocking the
 * realtime route), mutates suppliers on session A while B is offline,
 * then restores the route and verifies B catches up and reflects the
 * correct supplier count after reconnect.
 */

test.describe.configure({ retries: 3, timeout: 180_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });


async function addSupplier(page: Page, name: string, stamp: string) {
  await page.getByRole("button", { name: /add supplier/i }).first().click();
  const dlg = page.getByRole("dialog");
  await expect(dlg).toBeVisible();
  await dlg.getByLabel(/^name/i).fill(name);
  await dlg.getByLabel(/email/i).fill(`rc+${stamp}@example.com`);
  await dlg.getByLabel(/phone/i).fill("+923001112222");
  await fillIfPresent(dlg, /address/i, "Reconnect");
  await dlg.getByLabel(/country/i).fill("Pakistan");
  await dlg.getByRole("button", { name: /save|create|add/i }).last().click();
  await expect(dlg).toBeHidden();
}

test("supplier count recovers on B after a brief WebSocket disconnect", async () => {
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

    const baseline = await rowCount(pageB);
    const baselineHeader = (await headerCounts(pageB))?.total ?? baseline;

    // --- Simulate WebSocket disconnect on B by blocking realtime endpoints. ---
    // Supabase realtime uses /realtime/v1/websocket; we block both supabase + any
    // app-level sync poll so B is functionally offline w.r.t. live updates.
    // route() cannot intercept WebSocket handshakes — setOffline is what
    // actually severs realtime traffic for this context.
    await ctxB.setOffline(true);
    await ctxB.route(/\/rest\/v1\/suppliers/i, (route) => route.abort());
    // Force any open socket on B to drop
    await pageB.evaluate(() => {
      // @ts-expect-error - WebSocket may not be tracked globally
      (window as any).__sockets?.forEach?.((s: WebSocket) => s.close());
    });

    // While B is offline, A adds two suppliers
    const stamp = Date.now().toString().slice(-6);
    const n1 = `Recon A ${stamp}`;
    const n2 = `Recon B ${stamp}`;
    await addSupplier(pageA, n1, stamp);
    await addSupplier(pageA, n2, `${stamp}2`);

    // B should still be at baseline (offline; no updates received)
    await pageB.waitForTimeout(1500);
    expect(await rowCount(pageB)).toBe(baseline);

    // --- Restore connectivity on B and let realtime resubscribe ---
    await ctxB.setOffline(false);
    await ctxB.unroute(/\/rest\/v1\/suppliers/i);

    // Nudge the app to resubscribe (sync managers typically reconnect on focus)
    await pageB.evaluate(() => window.dispatchEvent(new Event("online")));
    await pageB.evaluate(() => window.dispatchEvent(new Event("focus")));

    // B should converge to baseline + 2 (rows + header) after reconnect
    await expectSupplierConvergence(
      pageB,
      { rows: baseline + 2, headerTotal: baselineHeader + 2 },
      { message: "reconnect" },
    );


    await expect(pageB.getByText(n1).filter({ visible: true }).first()).toBeVisible();
    await expect(pageB.getByText(n2).filter({ visible: true }).first()).toBeVisible();
  } finally {
    await ctxA.close();
    await ctxB.close();
    await browser.close();
  }
});
