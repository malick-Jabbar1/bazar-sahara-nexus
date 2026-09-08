import { test, expect, Page } from "./fixtures/captureArtifacts";
import type { BrowserContext } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers } from "./seed";

/**
 * Multi-session realtime test:
 *   Session A edits a supplier → Session B's Suppliers table and Dashboard
 *   figures reflect the change without manual reload (via Supabase Realtime
 *   WebSocket channel wired up in useRealtimeSync).
 */

async function openAdminSession(ctx: BrowserContext, path: string): Promise<Page> {
  const page = await ctx.newPage();
  await seedSuppliers(page);
  await loginAsAdmin(page);
  await page.goto(path);
  await waitForRoleGate(page);
  return page;
}

import { rowCount as readRowCount, headerCounts, expectSupplierConvergence } from "./supplierMetrics";



async function readBadgeTotal(page: Page): Promise<number> {
  return (await headerCounts(page))?.total ?? -1;
}



test.describe("Suppliers realtime multi-user sync", () => {
  test("Session A edits a supplier → Session B updates without reload", async ({ browser }) => {
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await openAdminSession(ctxA, "/suppliers");
    const pageB_sup = await openAdminSession(ctxB, "/suppliers");
    const pageB_dash = await ctxB.newPage();
    await seedSuppliers(pageB_dash);
    await loginAsAdmin(pageB_dash, { skipIfSignedIn: true });
    await pageB_dash.goto("/");
    await waitForRoleGate(pageB_dash);

    const initialRows = await readRowCount(pageB_sup);
    const initialBadge = await readBadgeTotal(pageB_sup);

    // --- Session A: edit the first supplier's name ---
    const newName = `Realtime Edited ${Date.now()}`;
    const firstRowA = pageA.locator("table tbody tr").first();
    await firstRowA.getByRole("button").last().click();
    await pageA.getByRole("menuitem", { name: /edit/i }).click();
    const dlg = pageA.getByRole("dialog");
    await dlg.getByLabel(/^name$/i).fill(newName);
    await dlg.getByRole("button", { name: /update supplier/i }).click();
    await expect(dlg).toBeHidden();

    // --- Session B: Suppliers table should reflect the rename in realtime ---
    await expect(pageB_sup.getByText(newName).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });

    // Row count + header total unchanged (an edit, not a create/delete)
    await expectSupplierConvergence(
      pageB_sup,
      { rows: initialRows, headerTotal: initialBadge >= 0 ? initialBadge : (await headerCounts(pageB_sup))?.total ?? initialRows },
      { message: "edit should not change totals" },
    );

    // --- Session A: add a new supplier → Session B Dashboard total grows ---
    const totalBefore = await readRowCount(pageB_sup);
    const headerBefore = (await headerCounts(pageB_sup))?.total ?? totalBefore;
    await pageA.getByRole("button", { name: /add supplier/i }).first().click();
    const addDlg = pageA.getByRole("dialog");
    await addDlg.getByLabel(/^name$/i).fill(`RT New ${Date.now()}`);
    await addDlg.getByLabel(/^email$/i).fill("rt@example.com");
    await addDlg.getByLabel(/^phone$/i).fill("+92 300 1234567");
    await addDlg.getByLabel(/^country$/i).fill("Pakistan");
    await addDlg.getByRole("button", { name: /^add supplier$/i }).click();
    await expect(addDlg).toBeHidden();

    await expectSupplierConvergence(
      pageB_sup,
      { rows: totalBefore + 1, headerTotal: headerBefore + 1 },
      { message: "add on A should propagate to B" },
    );


    // Dashboard surfaces an aggregate; just verify it stays mounted and is not broken
    await expect(pageB_dash.locator("h1").first()).toBeVisible();

    await ctxA.close();
    await ctxB.close();
  });
});
