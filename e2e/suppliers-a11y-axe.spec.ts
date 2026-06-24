import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { installSupplierSeed } from "./seed";

/**
 * Automated WCAG 2.1 AA scans for the Suppliers page across mobile + tablet,
 * covering the three primary surfaces: page chrome (filters), table/cards,
 * and the Add-Supplier modal. Uses @axe-core/playwright so failures include
 * the rule, element selector, and impact level.
 */

const BREAKPOINTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 820, height: 1180 },
] as const;

// Rules we intentionally skip for known-good Radix patterns and chart libs
// (these produce noise without indicating real user-facing problems).
const DISABLED_RULES = [
  "color-contrast", // tested separately; gradient backgrounds confuse axe
  "region",         // shadcn/Radix portals render outside <main>
];

for (const bp of BREAKPOINTS) {
  test.describe(`Suppliers a11y @ ${bp.name}`, () => {
    test.use({ viewport: { width: bp.width, height: bp.height } });

    test.beforeEach(async ({ page }) => {
      await installSupplierSeed(page);
      await loginAsAdmin(page);
      await page.goto("/suppliers");
      await waitForRoleGate(page);
      await page.waitForSelector("table, .md\\:hidden", { timeout: 10_000 });
    });

    test("page (filters + table/cards) has no WCAG 2.1 AA violations", async ({ page }) => {
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(DISABLED_RULES)
        .analyze();

      // Verbose diagnostic — surfaces the rule + selector in CI logs
      if (results.violations.length) {
        console.error(
          "axe violations on /suppliers:",
          JSON.stringify(
            results.violations.map((v) => ({
              id: v.id,
              impact: v.impact,
              help: v.help,
              nodes: v.nodes.map((n) => n.target),
            })),
            null,
            2,
          ),
        );
      }
      expect(results.violations, "Suppliers page must be WCAG AA clean").toEqual([]);
    });

    test("filter controls expose accessible names and keyboard reachability", async ({ page }) => {
      // Every Select trigger must have an accessible name (label or aria-label)
      const triggers = page.getByRole("combobox");
      const count = await triggers.count();
      expect(count, "page should expose at least Country/Currency/Payment filters").toBeGreaterThanOrEqual(3);
      for (let i = 0; i < count; i++) {
        const name = await triggers.nth(i).getAttribute("aria-label").catch(() => null);
        const labelledby = await triggers.nth(i).getAttribute("aria-labelledby");
        expect(name || labelledby, `combobox #${i} needs an accessible name`).toBeTruthy();
      }

      // Active-only switch is keyboard reachable + toggleable with Space
      const sw = page.getByRole("switch", { name: /active only/i });
      await expect(sw).toBeVisible();
      await sw.focus();
      const before = await sw.getAttribute("aria-checked");
      await page.keyboard.press("Space");
      const after = await sw.getAttribute("aria-checked");
      expect(after).not.toBe(before);
    });

    test("Add Supplier modal passes axe and traps focus", async ({ page }) => {
      await page.getByRole("button", { name: /add supplier/i }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();

      // Scope axe to the dialog so unrelated page issues don't dominate.
      const results = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .disableRules(DISABLED_RULES)
        .analyze();

      if (results.violations.length) {
        console.error(
          "axe violations on Add Supplier dialog:",
          JSON.stringify(
            results.violations.map((v) => ({
              id: v.id, impact: v.impact, help: v.help,
              nodes: v.nodes.map((n) => n.target),
            })),
            null,
            2,
          ),
        );
      }
      expect(results.violations).toEqual([]);

      // Tabbing several times must keep focus inside the dialog (Radix focus trap)
      for (let i = 0; i < 8; i++) await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => {
        const d = document.querySelector('[role="dialog"]');
        return d ? d.contains(document.activeElement) : false;
      });
      expect(inside, "focus must stay trapped within the dialog").toBe(true);

      // ESC closes via keyboard (no mouse)
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    });
  });
}
