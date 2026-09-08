import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, fillIfPresent } from "./helpers";

/**
 * Accessibility checks for Suppliers add / edit / confirm-delete dialogs.
 *
 * Verifies:
 *   - Dialog has role="dialog" or "alertdialog" and aria-modal
 *   - Focus moves INTO the dialog when it opens
 *   - Tab cycles inside the dialog (focus trap)
 *   - Escape closes the dialog and returns focus to the trigger
 */

async function assertFocusInsideDialog(page: Page, dialogSelector: string) {
  const active = await page.evaluate((sel) => {
    const dialog = document.querySelector(sel);
    return dialog ? dialog.contains(document.activeElement) : false;
  }, dialogSelector);
  expect(active, "focus should be trapped inside dialog").toBe(true);
}

test.describe("Suppliers dialogs accessibility", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("Add Supplier dialog: focus trap, ESC closes, focus returns", async ({ page }) => {
    const trigger = page.getByRole("button", { name: /add supplier/i }).first();
    await trigger.focus();
    await trigger.press("Enter");

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute("aria-modal", "true");

    // Focus should be inside the dialog
    await page.waitForTimeout(150);
    await assertFocusInsideDialog(page, '[role="dialog"]');

    // Tab a few times — focus must remain inside the dialog
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      await assertFocusInsideDialog(page, '[role="dialog"]');
    }

    // ESC closes
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    // Focus returns to the trigger. The table re-renders on close, so match the
    // focused element by its accessible name instead of a stale node handle.
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            return (el?.innerText || el?.getAttribute("aria-label") || "").trim();
          }),
        { timeout: 5_000 },
      )
      .toMatch(/add supplier/i);
  });

  test("Confirm-Delete alertdialog: focus trap and ESC cancels", async ({ page }) => {
    // Need at least one supplier row — create one if empty
    const firstRow = page.locator("table tbody tr").first();
    if ((await firstRow.count()) === 0) {
      await page.getByRole("button", { name: /add supplier/i }).click();
      const d = page.getByRole("dialog");
      await d.getByLabel(/^name/i).fill(`A11y ${Date.now().toString().slice(-5)}`);
      await d.getByLabel(/email/i).fill(`a11y+${Date.now()}@example.com`);
      await d.getByLabel(/phone/i).fill("+923000000000");
      await fillIfPresent(d, /address/i, "a");
      await d.getByLabel(/country/i).fill("Pakistan");
      await d.getByRole("button", { name: /save|create|add/i }).last().click();
      await expect(d).toBeHidden();
    }

    // Open the row's dropdown menu and choose Delete
    const row = page.locator("table tbody tr").first();
    await row.getByRole("button").last().click(); // MoreHorizontal trigger
    await page.getByRole("menuitem", { name: /delete/i }).click();

    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await expect(confirm).toHaveAttribute("aria-modal", "true");

    await page.waitForTimeout(150);
    await assertFocusInsideDialog(page, '[role="alertdialog"]');

    // Focus trap across Tab cycles
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      await assertFocusInsideDialog(page, '[role="alertdialog"]');
    }

    // ESC cancels
    await page.keyboard.press("Escape");
    await expect(confirm).toBeHidden();
  });
});
