import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { installSupplierSeed } from "./seed";

/**
 * Extended axe coverage for interactive surfaces NOT covered by the base
 * suppliers-a11y-axe spec: the Clear Filters / Apply controls, table
 * pagination (when present), and the Delete confirmation alert dialog.
 *
 * Runs at both mobile + tablet because each surface has its own responsive
 * tab order that we want to validate independently.
 */

const BREAKPOINTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
] as const;

const DISABLED_RULES = ["color-contrast", "region"];

for (const bp of BREAKPOINTS) {
  test.describe(`Suppliers a11y (controls) @ ${bp.name}`, () => {
    test.use({ viewport: { width: bp.width, height: bp.height } });

    test.beforeEach(async ({ page }) => {
      await installSupplierSeed(page);
      await loginAsAdmin(page);
      await page.goto("/suppliers");
      await waitForRoleGate(page);
      await page.waitForSelector("table, .md\\:hidden", { timeout: 10_000 });
    });

    test("filter Clear button is keyboard-reachable, labelled, and axe-clean", async ({ page }) => {
      // Activate a filter so the Clear Filters button appears
      await page.getByPlaceholder(/search suppliers/i).fill("Visual");
      const clearBtn = page.getByRole("button", { name: /clear filters/i });
      await expect(clearBtn).toBeVisible();

      // Focus via keyboard only
      await page.getByPlaceholder(/search suppliers/i).focus();
      let safety = 0;
      while (safety++ < 20) {
        await page.keyboard.press("Tab");
        const focused = await page.evaluate(() =>
          document.activeElement?.textContent?.toLowerCase() ?? "",
        );
        if (focused.includes("clear filters")) break;
      }
      expect(safety, "Clear Filters must be reachable via Tab").toBeLessThan(20);

      const results = await new AxeBuilder({ page })
        .include("button:has-text('Clear Filters')")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(DISABLED_RULES)
        .analyze();
      expect(results.violations).toEqual([]);

      // Pressing Enter clears filters (no mouse)
      await page.keyboard.press("Enter");
      await expect(page.getByPlaceholder(/search suppliers/i)).toHaveValue("");
    });

    test("pagination controls (if rendered) expose accessible names + keyboard nav", async ({ page }) => {
      const pagination = page.getByRole("navigation", { name: /pagination/i });
      const present = await pagination.count();
      test.skip(present === 0, "no pagination at current data size");

      const results = await new AxeBuilder({ page })
        .include('[role="navigation"][aria-label*="pagination" i]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(DISABLED_RULES)
        .analyze();
      expect(results.violations).toEqual([]);

      // Each pagination link/button must have an accessible name
      const items = pagination.getByRole("link").or(pagination.getByRole("button"));
      const n = await items.count();
      for (let i = 0; i < n; i++) {
        const el = items.nth(i);
        const name = (await el.getAttribute("aria-label")) || (await el.textContent());
        expect(name?.trim(), `pagination item #${i} needs an accessible name`).toBeTruthy();
      }
    });

    test("delete confirmation alertdialog passes axe + traps focus", async ({ page }) => {
      // Open the row menu and trigger Delete
      const firstRow = page.locator("table tbody tr").first();
      const visible = await firstRow.count();
      test.skip(visible === 0, "no table rows in mobile-card layout for this breakpoint");

      await firstRow.getByRole("button").last().click();
      await page.getByRole("menuitem", { name: /delete/i }).click();

      const alert = page.getByRole("alertdialog");
      await expect(alert).toBeVisible();

      const results = await new AxeBuilder({ page })
        .include('[role="alertdialog"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(DISABLED_RULES)
        .analyze();
      if (results.violations.length) {
        console.error("alertdialog violations:", JSON.stringify(results.violations, null, 2));
      }
      expect(results.violations).toEqual([]);

      // Tab repeatedly — focus must stay trapped inside the alertdialog
      for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
      const trapped = await page.evaluate(() => {
        const d = document.querySelector('[role="alertdialog"]');
        return d ? d.contains(document.activeElement) : false;
      });
      expect(trapped).toBe(true);

      // ESC dismisses
      await page.keyboard.press("Escape");
      await expect(alert).toBeHidden();
    });
  });
}
