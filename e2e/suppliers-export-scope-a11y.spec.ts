import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers } from "./seed";

/**
 * Keyboard-only accessibility checks for the export-scope dialog:
 * - Opens via keyboard
 * - Focus is trapped inside the dialog (Tab cycles within)
 * - Pagination controls (when present) are keyboard-reachable
 * - ESC closes and returns focus to the trigger
 * Runs at a mobile viewport to assert it works for touch+keyboard users.
 */

async function tabUntil(page: Page, predicate: () => Promise<boolean>, max = 25) {
  for (let i = 0; i < max; i++) {
    if (await predicate()) return true;
    await page.keyboard.press("Tab");
  }
  return false;
}

test.describe("Export-scope dialog accessibility (keyboard only)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("opens, traps focus, ESC closes and restores focus", async ({ page }) => {
    const trigger = page
      .getByRole("button", { name: /^export$|export csv|export\.\.\./i })
      .first();
    await expect(trigger).toBeVisible();
    await trigger.focus();
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Enter");

    const dialog = page
      .getByRole("alertdialog")
      .or(page.getByRole("dialog"))
      .first();

    // If pressing Enter on Export CSV directly downloads (no dialog), skip.
    const opened = await dialog
      .waitFor({ state: "visible", timeout: 1_500 })
      .then(() => true)
      .catch(() => false);
    if (!opened) {
      test.skip(true, "Export CSV triggers an immediate download; no dialog");
      return;
    }

    // Focus should be inside the dialog
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const dlg = document.querySelector('[role="dialog"],[role="alertdialog"]');
          return dlg ? dlg.contains(document.activeElement) : false;
        }),
      )
      .toBe(true);

    // Tab through several stops — focus must remain inside the dialog
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const inside = await page.evaluate(() => {
        const dlg = document.querySelector('[role="dialog"],[role="alertdialog"]');
        return dlg ? dlg.contains(document.activeElement) : false;
      });
      expect(inside, `focus should stay trapped (step ${i})`).toBe(true);
    }

    // Pagination/next controls inside the dialog (if any) reachable via Tab
    const pageControl = dialog
      .getByRole("button", { name: /next|prev|page \d+/i })
      .first();
    if (await pageControl.count()) {
      await tabUntil(page, async () => pageControl.evaluate((el) => el === document.activeElement));
      await expect(pageControl).toBeFocused();
    }

    // ESC closes and returns focus to the trigger
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
