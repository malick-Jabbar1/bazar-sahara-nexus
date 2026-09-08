import { test, expect } from "./fixtures/captureArtifacts";
import { chromium, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD, fillIfPresent } from "./helpers";
import { rowCount, headerCounts, expectSupplierConvergence } from "./supplierMetrics";

/**
 * Deterministic two-browser realtime sync test.
 *
 * Uses the shared captureArtifacts fixture so failures upload HAR +
 * console + websocket + timeline artifacts, and the shared
 * expectSupplierConvergence helper so selectors + polling logic stay in
 * one place across every realtime/visual/axe spec.
 */

test.describe.configure({ retries: 3, timeout: 120_000 });
test.use({ actionTimeout: 20_000, navigationTimeout: 45_000 });

test.describe("Realtime multi-session — deterministic metric sync", () => {
  test("supplier added in session A appears as +1 row + header in session B without reload", async () => {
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

      const rowsBefore = await rowCount(pageB);
      const headerBefore = (await headerCounts(pageB))?.total ?? rowsBefore;

      // Mutate from session A
      const supplierName = `RT Supplier ${Date.now().toString().slice(-6)}`;
      await pageA.getByRole("button", { name: /add supplier/i }).first().click();
      const dialog = pageA.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByLabel(/^name/i).fill(supplierName);
      await dialog.getByLabel(/email/i).fill(`rt+${Date.now()}@example.com`);
      await dialog.getByLabel(/phone/i).fill("+923009999999");
      await fillIfPresent(dialog, /address/i, "RT 1");
      await dialog.getByLabel(/country/i).fill("Pakistan");
      await dialog.getByRole("button", { name: /save|create|add/i }).last().click();
      await expect(dialog).toBeHidden();

      // Row count + dashboard header figure converge together via shared helper
      await expectSupplierConvergence(
        pageB,
        { rows: rowsBefore + 1, headerTotal: headerBefore + 1 },
        { message: "realtime-multiuser add" },
      );

      await expect(pageB.getByText(supplierName).first()).toBeVisible({ timeout: 5_000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
      await browser.close();
    }
  });
});
