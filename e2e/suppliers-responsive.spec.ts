import { test, expect, devices } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

/**
 * Suppliers responsive layout + dialog keyboard usability across
 * mobile and tablet breakpoints.
 */

const BREAKPOINTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
] as const;

for (const bp of BREAKPOINTS) {
  test.describe(`Suppliers @ ${bp.name} (${bp.width}x${bp.height})`, () => {
    test.use({ viewport: { width: bp.width, height: bp.height } });

    test.beforeEach(async ({ page }) => {
      await loginAsAdmin(page);
      await page.goto("/suppliers");
      await waitForRoleGate(page);
    });

    test("header + filters fit the viewport without horizontal overflow", async ({ page }) => {
      // No element should push horizontal scroll
      const scrollW = await page.evaluate(() => document.documentElement.scrollWidth);
      const clientW = await page.evaluate(() => document.documentElement.clientWidth);
      expect(scrollW, "no horizontal overflow").toBeLessThanOrEqual(clientW + 1);

      // Key actions visible and clickable
      const addBtn = page.getByRole("button", { name: /add supplier/i }).first();
      await expect(addBtn).toBeVisible();
      const box = await addBtn.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(bp.width + 1);
      }

      // At mobile width the card list (md:hidden) should render; at tablet the table
      if (bp.name === "mobile") {
        await expect(page.locator(".md\\:hidden").first()).toBeVisible();
      } else {
        // tablet >= md, desktop table is visible
        const desktopTable = page.locator("table");
        if ((await desktopTable.count()) > 0) {
          await expect(desktopTable.first()).toBeVisible();
        }
      }
    });

    test("Add Supplier dialog is fully reachable via keyboard", async ({ page }) => {
      const trigger = page.getByRole("button", { name: /add supplier/i }).first();
      await trigger.focus();
      await trigger.press("Enter");

      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      // Dialog must fit within viewport (no off-screen content)
      const box = await dialog.boundingBox();
      expect(box).not.toBeNull();
      if (box) {
        expect(box.width).toBeLessThanOrEqual(bp.width + 1);
        expect(box.x).toBeGreaterThanOrEqual(0);
      }

      // Tab through fields and type
      await page.keyboard.press("Tab");
      await page.keyboard.type(`KB ${bp.name} ${Date.now().toString().slice(-4)}`);

      // Focus should stay inside the dialog after several Tabs
      for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
      const focusInside = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        return d ? d.contains(document.activeElement) : false;
      });
      expect(focusInside).toBe(true);

      // ESC closes without mouse
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  });
}
