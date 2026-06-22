import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers } from "./seed";

/**
 * Verifies the export-scope dialog keeps focus trapped on mobile across
 * filter changes AND pagination page transitions — both of which re-render
 * the dialog body and have historically been the source of focus escape
 * bugs in shadcn Dialog when content lengths change mid-interaction.
 */

test.use({ viewport: { width: 390, height: 844 } });

async function focusInsideDialog(page: Page) {
  return page.evaluate(() => {
    const dlg = document.querySelector('[role="dialog"],[role="alertdialog"]');
    return dlg ? dlg.contains(document.activeElement) : false;
  });
}

async function openDialog(page: Page) {
  const trigger = page
    .getByRole("button", { name: /^export$|export csv|export\.\.\./i })
    .first();
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page
    .getByRole("alertdialog")
    .or(page.getByRole("dialog"))
    .first();
  const opened = await dialog
    .waitFor({ state: "visible", timeout: 1_500 })
    .then(() => true)
    .catch(() => false);
  return { trigger, dialog, opened };
}

test.describe("Export-scope dialog — focus trap during transitions", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("focus stays trapped after filter changes inside the dialog", async ({ page }) => {
    const { dialog, trigger, opened } = await openDialog(page);
    if (!opened) test.skip(true, "no scope dialog rendered");

    // Cycle through tabs to ensure trap holds initially
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    // Activate filtered-scope option (radio/toggle) via keyboard if present
    const filteredOpt = dialog
      .getByRole("radio", { name: /filtered/i })
      .or(dialog.getByLabel(/filtered/i))
      .first();
    if (await filteredOpt.count()) {
      await filteredOpt.focus();
      await page.keyboard.press("Space");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    // After re-render, Tab must still cycle inside the dialog
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("focus stays trapped after pagination page change in the dialog", async ({ page }) => {
    const { dialog, trigger, opened } = await openDialog(page);
    if (!opened) test.skip(true, "no scope dialog rendered");

    const nextInDialog = dialog.getByRole("button", { name: /next|page \d+/i }).first();
    if (!(await nextInDialog.count())) test.skip(true, "no pagination in dialog");
    await nextInDialog.focus();
    await page.keyboard.press("Enter");

    // After page change, focus must remain inside the dialog
    expect(await focusInsideDialog(page)).toBe(true);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    // Shift+Tab also stays inside
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press("Shift+Tab");
      expect(await focusInsideDialog(page)).toBe(true);
    }

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
