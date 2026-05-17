import { test, expect, chromium, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, ADMIN_EMAIL, ADMIN_PASSWORD } from "./helpers";

/**
 * Deterministic two-browser realtime sync test.
 *
 * Asserts SPECIFIC metric changes (not generic page text):
 *   1. Read suppliers row count in session B
 *   2. Add a supplier in session A
 *   3. Assert session B's suppliers row count = before + 1 within timeout
 *      (no manual reload — pure realtime propagation)
 *   4. Read the "X of Y suppliers" badge to corroborate
 */

async function readSupplierRowCount(page: Page): Promise<number> {
  return await page.locator("table tbody tr").count();
}

async function readSupplierBadgeTotal(page: Page): Promise<number | null> {
  // Badge text shape: "12 of 12 suppliers"
  const badge = page.getByText(/\d+\s+of\s+\d+\s+suppliers/i).first();
  if ((await badge.count()) === 0) return null;
  const txt = await badge.innerText();
  const m = txt.match(/of\s+(\d+)\s+suppliers/i);
  return m ? Number(m[1]) : null;
}

test.describe("Realtime multi-session — deterministic metric sync", () => {
  test("supplier added in session A appears as +1 row in session B without reload", async () => {
    test.setTimeout(90_000);
    const browser = await chromium.launch();
    const ctxA = await browser.newContext();
    const ctxB = await browser.newContext();
    const pageA = await ctxA.newPage();
    const pageB = await ctxB.newPage();

    try {
      await loginAsAdmin(pageA);
      await loginAsAdmin(pageB, { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });

      // Both sessions land on /suppliers and stay there for the whole test
      await pageA.goto("/suppliers");
      await waitForRoleGate(pageA);
      await pageB.goto("/suppliers");
      await waitForRoleGate(pageB);
      await pageB.waitForSelector("table tbody tr, [data-empty]", { timeout: 10_000 }).catch(() => {});

      const rowsBefore = await readSupplierRowCount(pageB);
      const badgeBefore = await readSupplierBadgeTotal(pageB);

      // Mutate from session A
      const supplierName = `RT Supplier ${Date.now().toString().slice(-6)}`;
      await pageA.getByRole("button", { name: /add supplier/i }).first().click();
      const dialog = pageA.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await dialog.getByLabel(/^name/i).fill(supplierName);
      await dialog.getByLabel(/email/i).fill(`rt+${Date.now()}@example.com`);
      await dialog.getByLabel(/phone/i).fill("+923009999999");
      await dialog.getByLabel(/address/i).fill("RT 1");
      await dialog.getByLabel(/country/i).fill("Pakistan");
      await dialog.getByRole("button", { name: /save|create|add/i }).last().click();
      await expect(dialog).toBeHidden();

      // Deterministic poll: row count in B must strictly increase by 1
      await expect
        .poll(() => readSupplierRowCount(pageB), {
          timeout: 15_000,
          intervals: [200, 400, 800, 1200],
          message: "Session B should receive realtime supplier insert (+1 row)",
        })
        .toBe(rowsBefore + 1);

      // Corroborate with the visible badge total
      if (badgeBefore !== null) {
        await expect
          .poll(() => readSupplierBadgeTotal(pageB), { timeout: 5_000 })
          .toBe(badgeBefore + 1);
      }

      // The exact row must be visible in B
      await expect(pageB.getByText(supplierName)).toBeVisible({ timeout: 5_000 });
    } finally {
      await ctxA.close();
      await ctxB.close();
      await browser.close();
    }
  });
});
