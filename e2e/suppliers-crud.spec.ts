import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, fillIfPresent } from "./helpers";

/**
 * Full Suppliers CRUD flow with table-update assertions:
 *   create → row appears
 *   edit   → row reflects new name
 *   toggle active → status badge flips Active/Inactive
 *   delete → row disappears and count decreases by 1
 */

const stamp = () => Date.now().toString().slice(-6);

test.describe("Suppliers CRUD lifecycle", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("create → edit → toggle active → delete updates the table", async ({ page }) => {
    const name = `CRUD Supplier ${stamp()}`;
    const renamed = `${name} EDITED`;

    const tableRows = page.locator("table tbody tr");
    const countBefore = await tableRows.count();

    // CREATE
    await page.getByRole("button", { name: /add supplier/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/^name/i).fill(name);
    await dialog.getByLabel(/contact person/i).fill("QA Bot");
    await dialog.getByLabel(/email/i).fill(`crud+${stamp()}@example.com`);
    await dialog.getByLabel(/phone/i).fill("+923001234567");
    await fillIfPresent(dialog, /address/i, "1 CRUD Rd");
    await dialog.getByLabel(/country/i).fill("Pakistan");
    await dialog.getByRole("button", { name: /save|create|add/i }).last().click();
    await expect(dialog).toBeHidden();

    const newRow = page.locator("tr", { hasText: name });
    await expect(newRow).toBeVisible();
    await expect(tableRows).toHaveCount(countBefore + 1);

    // EDIT
    await newRow.getByRole("button").last().click(); // MoreHorizontal trigger
    await page.getByRole("menuitem", { name: /edit/i }).click();
    const editDialog = page.getByRole("dialog");
    await expect(editDialog).toBeVisible();
    await editDialog.getByLabel(/^name/i).fill(renamed);
    await editDialog.getByRole("button", { name: /save|update/i }).last().click();
    await expect(editDialog).toBeHidden();
    await expect(page.locator("tr", { hasText: renamed })).toBeVisible();
    await expect(page.locator("tr", { hasText: name }).filter({ hasNotText: "EDITED" })).toHaveCount(0);

    // TOGGLE ACTIVE — re-open edit dialog and flip the Active switch, save.
    const editedRow = page.locator("tr", { hasText: renamed });
    const initialBadge = (await editedRow.getByText(/^(Active|Inactive)$/i).first().innerText()).trim();

    await editedRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    const editDialog2 = page.getByRole("dialog");
    const activeSwitch = editDialog2.locator('[role="switch"]').first();
    if (await activeSwitch.count()) await activeSwitch.click();
    else await editDialog2.getByLabel(/active/i).first().click();
    await editDialog2.getByRole("button", { name: /save|update/i }).last().click();
    await expect(editDialog2).toBeHidden();

    const flippedExpected = /^active$/i.test(initialBadge) ? /^inactive$/i : /^active$/i;
    await expect(
      page.locator("tr", { hasText: renamed }).getByText(flippedExpected).first(),
    ).toBeVisible();

    // DELETE
    const afterEditRow = page.locator("tr", { hasText: renamed });
    await afterEditRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await confirm.getByRole("button", { name: /delete|confirm|yes/i }).click();
    await expect(page.locator("tr", { hasText: renamed })).toHaveCount(0);
    await expect(tableRows).toHaveCount(countBefore);
  });
});
