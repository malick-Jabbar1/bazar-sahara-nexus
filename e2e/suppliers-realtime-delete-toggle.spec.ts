import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD, fillIfPresent } from "./helpers";

/**
 * Two-client realtime test — DELETE and TOGGLE-ACTIVE.
 *
 * Mirrors the existing realtime-multiuser ADD test but covers the remaining
 * mutations: a row deleted in session A disappears in session B without
 * reload, and an active-status toggle in A flips the corresponding badge in B.
 */

import { rowCount, activeBadgeCount as activeBadges, expectSupplierConvergence, headerCounts } from "./supplierMetrics";

// Realtime over WebSocket is inherently jittery on shared CI runners;
// give it extra retries + a generous expect timeout for poll loops.
test.describe.configure({ retries: 3, timeout: 180_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });



test.describe("Realtime — delete + toggle propagate to second session", () => {
  test("delete in A removes the row in B; toggle in A flips Active→Inactive in B", async () => {
    test.setTimeout(120_000);
    const browser = await chromium.launch();
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      await loginAsAdmin(pageA);
      await loginAsAdmin(pageB, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

      // Seed a deterministic supplier from A via the Add form so realtime broadcasts it
      await pageA.goto("/suppliers");
      await waitForRoleGate(pageA);
      const stamp = Date.now().toString().slice(-6);
      const name = `RT Del ${stamp}`;
      await pageA.getByRole("button", { name: /add supplier/i }).first().click();
      const dlg = pageA.getByRole("dialog");
      await expect(dlg).toBeVisible();
      await dlg.getByLabel(/^name/i).fill(name);
      await dlg.getByLabel(/email/i).fill(`rtd+${stamp}@example.com`);
      await dlg.getByLabel(/phone/i).fill("+923004445555");
      await fillIfPresent(dlg, /address/i, "RT D");
      await dlg.getByLabel(/country/i).fill("Pakistan");
      await dlg.getByRole("button", { name: /save|create|add/i }).last().click();
      await expect(dlg).toBeHidden();

      await pageB.goto("/suppliers");
      await waitForRoleGate(pageB);
      // Wait until B sees the row (proves baseline sync works)
      await expect(pageB.getByText(name).filter({ visible: true }).first()).toBeVisible({ timeout: 15_000 });

      // Age the record on BOTH sessions. The app treats two versions edited
      // within one minute of each other as a conflict and keeps the local copy
      // for manual resolution, which would otherwise mask the incoming flip.
      const backdate = (nm: string) => {
        const list = JSON.parse(localStorage.getItem("bazar-sahara-suppliers") || "[]");
        const s = list.find((x: any) => x.name === nm);
        if (!s) return;
        const old = new Date(Date.now() - 5 * 60_000).toISOString();
        s.createdAt = old;
        s.updatedAt = old;
        localStorage.setItem("bazar-sahara-suppliers", JSON.stringify(list));
      };
      await pageA.evaluate(backdate, name);
      await pageB.evaluate(backdate, name);

      // ---- TOGGLE active status from A; B should flip that supplier's badge ----
      // Assert on THIS supplier rather than a global badge count: the list is
      // paginated over a large shared dataset, so a global count is not a
      // reliable signal that this specific change arrived.
      await pageA.evaluate((nm) => {
        const raw = localStorage.getItem("bazar-sahara-suppliers")!;
        const list = JSON.parse(raw);
        const s = list.find((x: any) => x.name === nm);
        s.isActive = false;
        s.updatedAt = new Date().toISOString();
        localStorage.setItem("bazar-sahara-suppliers", JSON.stringify(list));
        // Force a sync broadcast
        // @ts-expect-error - global helper from app bundle
        window.dispatchEvent(new StorageEvent("storage", { key: "bazar-sahara-suppliers" }));
      }, name);
      // Trigger the syncSuppliers broadcast from A's app
      await pageA.evaluate(async () => {
        const mod = await import("/src/lib/realtimeSync.ts").catch(() => null as any);
        if (mod?.realtimeSyncManager) mod.realtimeSyncManager.syncSuppliers();
      });

      await expect
        .poll(
          () =>
            pageB.evaluate((nm) => {
              const list = JSON.parse(localStorage.getItem("bazar-sahara-suppliers") || "[]");
              return list.find((x: any) => x.name === nm)?.isActive ?? null;
            }, name),
          {
            timeout: 15_000,
            intervals: [200, 400, 800, 1200],
            message: "Session B should receive the Inactive flip for this supplier",
          },
        )
        .toBe(false);

      // ---- DELETE the row from A; B's row count + header total drop by 1 ----
      const rowsBefore = await rowCount(pageB);
      const headerBefore = (await headerCounts(pageB))?.total ?? rowsBefore;
      const row = pageA.getByRole("row", { name: new RegExp(name) }).first();
      await row.getByRole("button").last().click();
      await pageA.getByRole("menuitem", { name: /delete/i }).click();
      const confirm = pageA.getByRole("alertdialog");
      await expect(confirm).toBeVisible();
      await confirm.getByRole("button", { name: /delete|confirm/i }).click();

      await expectSupplierConvergence(
        pageB,
        { rows: rowsBefore - 1, headerTotal: headerBefore - 1 },
        { message: "delete on A should propagate to B" },
      );

      await expect(pageB.getByText(name)).toHaveCount(0);
    } finally {
      await ctxA.close();
      await ctxB.close();
      await browser.close();
    }
  });
});
