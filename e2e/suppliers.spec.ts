import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, fillIfPresent } from "./helpers";

const stamp = () => Date.now().toString().slice(-6);

test.describe("Suppliers CRUD + filters", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("add → edit → disable → delete supplier", async ({ page }) => {
    const name = `E2E Supplier ${stamp()}`;
    const renamed = `${name} (edited)`;

    // ADD
    await page.getByRole("button", { name: /add supplier/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/^name/i).fill(name);
    await fillIfPresent(dialog, /contact person/i, "Jane Doe");
    await dialog.getByLabel(/email/i).fill(`e2e+${stamp()}@example.com`);
    await dialog.getByLabel(/phone/i).fill("+923001234567");
    await fillIfPresent(dialog, /address/i, "1 Test Rd");
    await dialog.getByLabel(/country/i).fill("Pakistan");
    await dialog.getByRole("button", { name: /save|create|add/i }).last().click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(name).filter({ visible: true }).first()).toBeVisible();

    // EDIT
    const row = page.locator("tr", { hasText: name });
    await row.getByRole("button", { name: /edit/i }).first().click();
    const editDialog = page.getByRole("dialog");
    const nameInput = editDialog.getByLabel(/^name/i);
    await nameInput.fill(renamed);
    await editDialog.getByRole("button", { name: /save|update/i }).last().click();
    await expect(editDialog).toBeHidden();
    await expect(page.getByText(renamed).filter({ visible: true }).first()).toBeVisible();

    // DISABLE (toggle active) — looks for a status toggle/switch on the row
    const editedRow = page.locator("tr", { hasText: renamed });
    const toggle = editedRow.locator('[role="switch"], button:has-text("Disable"), button:has-text("Deactivate")').first();
    if (await toggle.count()) {
      await toggle.click();
    }

    // DELETE — confirm dialog must appear
    await editedRow.getByRole("button", { name: /delete|remove/i }).first().click();
    const confirm = page.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText(/delete|remove|sure/i);
    await confirm.getByRole("button", { name: /delete|confirm|yes/i }).click();
    await expect(page.getByText(renamed)).toHaveCount(0);
  });

  test("search filter narrows the table", async ({ page }) => {
    await page.getByPlaceholder(/search/i).first().fill("zzz-no-match-xyz");
    await expect(page.locator("table tbody tr")).toHaveCount(0).catch(async () => {
      await expect(page.getByText(/no suppliers/i)).toBeVisible();
    });
  });

  test("country, currency, payment, onlyActive selects are interactive", async ({ page }) => {
    // The page renders 3 select triggers + an "active only" switch/toggle.
    const triggers = page.locator('[role="combobox"]');
    const count = await triggers.count();
    expect(count).toBeGreaterThanOrEqual(3);

    for (let i = 0; i < Math.min(count, 3); i++) {
      await triggers.nth(i).click();
      const firstOption = page.getByRole("option").first();
      await expect(firstOption).toBeVisible();
      await firstOption.click();
    }

    const activeToggle = page.getByLabel(/active only|only active/i)
      .or(page.locator('[role="switch"]').first());
    if (await activeToggle.count()) {
      await activeToggle.first().click();
    }
  });
});
