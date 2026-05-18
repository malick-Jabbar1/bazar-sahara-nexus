import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers } from "./seed";

/**
 * Verifies that Add/Edit Supplier dialogs surface required-field and format
 * validation errors, including via keyboard-only submission (Enter key).
 */

test.describe("Suppliers validation", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("Add: empty submission shows required errors", async ({ page }) => {
    await page.getByRole("button", { name: /add supplier/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    await dialog.getByRole("button", { name: /^add supplier$/i }).click();

    await expect(dialog.getByText(/name is required/i)).toBeVisible();
    await expect(dialog.getByText(/invalid email/i)).toBeVisible();
    await expect(dialog.getByText(/phone is required/i)).toBeVisible();
    await expect(dialog.getByText(/country is required/i)).toBeVisible();
  });

  test("Add: invalid email format is rejected (keyboard-only Enter submit)", async ({ page }) => {
    await page.getByRole("button", { name: /add supplier/i }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Fill via keyboard
    await dialog.getByLabel(/^name$/i).fill("Keyboard Co");
    await dialog.getByLabel(/^email$/i).fill("not-an-email");
    await dialog.getByLabel(/^phone$/i).fill("+1 555 0000");
    await dialog.getByLabel(/^country$/i).fill("Pakistan");

    // Submit via Enter — focus must be inside the form
    await dialog.getByLabel(/^country$/i).press("Enter");

    await expect(dialog.getByText(/invalid email/i)).toBeVisible();
    // Dialog should remain open
    await expect(dialog).toBeVisible();
  });

  test("Edit: clearing required name shows error and blocks save", async ({ page }) => {
    // Open the row menu for the first seeded supplier
    const firstRow = page.locator("table tbody tr").first();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    const nameInput = dialog.getByLabel(/^name$/i);
    await nameInput.fill("");
    await dialog.getByRole("button", { name: /update supplier/i }).click();

    await expect(dialog.getByText(/name is required/i)).toBeVisible();
    await expect(dialog).toBeVisible();
  });
});
