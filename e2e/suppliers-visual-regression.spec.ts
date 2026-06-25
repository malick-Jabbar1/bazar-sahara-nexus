import { test, expect } from "./fixtures/captureArtifacts";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

// Pixel diffs are sensitive to font loading + animation timing on CI.
// Retry twice and lengthen the per-assertion timeout so a single slow
// frame doesn't fail the suite.
test.describe.configure({ retries: 2, timeout: 90_000 });
test.use({ actionTimeout: 15_000 });


/**
 * Visual regression for the Suppliers page across mobile + tablet.
 * Asserts table/cards + filter panel + Add-Supplier modal layout do not drift.
 * Dynamic text (badge totals, dates) is masked so seeded data variance doesn't
 * cause false positives.
 */

const BREAKPOINTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
] as const;

for (const bp of BREAKPOINTS) {
  test.describe(`Suppliers visual @ ${bp.name}`, () => {
    test.use({ viewport: { width: bp.width, height: bp.height } });

    test.beforeEach(async ({ page }) => {
      // Stabilize seed data so screenshots are deterministic
      await page.addInitScript(() => {
        const fixed = [
          { id: "v-1", name: "Visual A", email: "a@x.com", phone: "1", address: "x",
            country: "Pakistan", currency: "PKR", paymentMethod: "cash", isActive: true,
            createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z" },
          { id: "v-2", name: "Visual B", email: "b@x.com", phone: "2", address: "y",
            country: "USA", currency: "USD", paymentMethod: "bank", isActive: false,
            createdAt: "2025-01-01T00:00:00.000Z", updatedAt: "2025-01-01T00:00:00.000Z" },
        ];
        localStorage.setItem("bazar-sahara-suppliers", JSON.stringify(fixed));
        localStorage.setItem("bazar-sahara-version", JSON.stringify("2.0.0"));
      });

      await loginAsAdmin(page);
      await page.goto("/suppliers");
      await waitForRoleGate(page);
      await page.waitForSelector("table, .md\\:hidden", { timeout: 10_000 });
    });

    test("page layout (table/cards + filters + header) matches baseline", async ({ page }) => {
      // Mask volatile bits: result-count badge, any timestamps
      const masks = [
        page.getByText(/\d+\s+of\s+\d+\s+suppliers/i),
        page.locator("[data-testid='sync-indicator'], time"),
      ];
      await expect(page).toHaveScreenshot(`suppliers-${bp.name}.png`, {
        fullPage: false,
        mask: masks,
        maxDiffPixelRatio: 0.02,
        animations: "disabled",
      });
    });

    test("Add Supplier modal layout matches baseline", async ({ page }) => {
      await page.getByRole("button", { name: /add supplier/i }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      // Ensure animations settled
      await page.waitForTimeout(150);
      await expect(dialog).toHaveScreenshot(`suppliers-modal-${bp.name}.png`, {
        maxDiffPixelRatio: 0.02,
        animations: "disabled",
      });
    });

    test("page has no horizontal overflow at this breakpoint (a11y)", async ({ page }) => {
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientW = await page.evaluate(() => document.documentElement.clientWidth);
      expect(scrollW).toBeLessThanOrEqual(clientW + 1);
    });
  });
}
