import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, searchSuppliers } from "./helpers";
import { seedSuppliers, seedLegacySuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Persistence + migration checks:
 *  1. Create / edit / toggle-active / delete operations survive a hard reload.
 *  2. Older (1.x) localStorage data migrates to 2.0.0 and the Suppliers
 *     table renders without errors.
 */

test.describe("Suppliers persistence after reload", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("create persists across reload", async ({ page }) => {
    const newName = `Persist Co ${Date.now()}`;
    await page.getByRole("button", { name: /add supplier/i }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^name$/i).fill(newName);
    await dialog.getByLabel(/^email$/i).fill("persist@example.com");
    await dialog.getByLabel(/^phone$/i).fill("+92 300 9999999");
    await dialog.getByLabel(/^country$/i).fill("Pakistan");
    await dialog.getByRole("button", { name: /^add supplier$/i }).click();
    await expect(dialog).toBeHidden();

    await searchSuppliers(page, newName);
    await expect(page.getByText(newName).filter({ visible: true }).first()).toBeVisible();
    await page.reload();
    await waitForRoleGate(page);
    await searchSuppliers(page, newName);
    await expect(page.getByText(newName).filter({ visible: true }).first()).toBeVisible();
  });

  test("edit persists across reload", async ({ page }) => {
    const renamed = `Renamed Co ${Date.now()}`;
    const firstRow = page.locator("table tbody tr").first();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^name$/i).fill(renamed);
    await dialog.getByRole("button", { name: /update supplier/i }).click();
    await expect(dialog).toBeHidden();

    await searchSuppliers(page, renamed);
    await expect(page.getByText(renamed).filter({ visible: true }).first()).toBeVisible();
    await page.reload();
    await waitForRoleGate(page);
    await searchSuppliers(page, renamed);
    await expect(page.getByText(renamed).filter({ visible: true }).first()).toBeVisible();
  });

  test("toggle active (edit form switch) persists across reload", async ({ page }) => {
    // Pick the first row, flip Active Supplier switch, save, reload, verify
    const firstRow = page.locator("table tbody tr").first();
    const nameCell = (await firstRow.locator("td").first().innerText()).trim();
    await firstRow.getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /edit/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("switch").click();
    await dialog.getByRole("button", { name: /update supplier/i }).click();
    await expect(dialog).toBeHidden();

    await searchSuppliers(page, nameCell);
    const statusBefore = await page
      .locator("table tbody tr", { hasText: nameCell })
      .locator('td:has-text("Active"), td:has-text("Inactive")')
      .first()
      .innerText();

    await page.reload();
    await waitForRoleGate(page);
    await searchSuppliers(page, nameCell);

    const statusAfter = await page
      .locator("table tbody tr", { hasText: nameCell })
      .locator('td:has-text("Active"), td:has-text("Inactive")')
      .first()
      .innerText();

    expect(statusAfter).toBe(statusBefore);
  });

  test("delete persists across reload", async ({ page }) => {
    // Create a uniquely named supplier first: the shared dataset can already
    // contain rows with the seeded names, which makes a name-based
    // "is it gone?" assertion ambiguous.
    const targetName = `Delete Me ${Date.now()}`;
    await page.getByRole("button", { name: /add supplier/i }).first().click();
    const addDialog = page.getByRole("dialog");
    await addDialog.getByLabel(/^name$/i).fill(targetName);
    await addDialog.getByLabel(/^email$/i).fill("delete@example.com");
    await addDialog.getByLabel(/^phone$/i).fill("+92 300 8888888");
    await addDialog.getByLabel(/^country$/i).fill("Pakistan");
    await addDialog.getByRole("button", { name: /^add supplier$/i }).click();
    await expect(addDialog).toBeHidden();

    await searchSuppliers(page, targetName);
    const targetRow = page.locator("table tbody tr", { hasText: targetName });
    await expect(targetRow.first()).toBeVisible();
    await targetRow.first().getByRole("button").last().click();
    await page.getByRole("menuitem", { name: /delete/i }).click();
    const confirm = page.getByRole("alertdialog");
    await confirm.getByRole("button", { name: /delete/i }).click();
    await expect(confirm).toBeHidden();

    await expect(page.getByText(targetName)).toHaveCount(0);
    await page.reload();
    await waitForRoleGate(page);
    await searchSuppliers(page, targetName);
    await expect(page.getByText(targetName)).toHaveCount(0);
  });
});

test.describe("Suppliers legacy storage migration", () => {
  test("1.x supplier blob migrates and renders without errors", async ({ page }) => {
    await seedLegacySuppliers(page);

    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);

    // Both legacy rows should be visible after migration
    await expect(page.getByText("Legacy One").filter({ visible: true }).first()).toBeVisible();
    await expect(page.getByText("Legacy Two").filter({ visible: true }).first()).toBeVisible();

    // The new key should now hold the migrated array and the old key should be cleared
    const migrated = await page.evaluate(() => ({
      newKey: localStorage.getItem("bazar-sahara-suppliers"),
      oldKey: localStorage.getItem("suppliers"),
      version: localStorage.getItem("bazar-sahara-version"),
    }));
    expect(migrated.newKey).toBeTruthy();
    expect(migrated.oldKey).toBeNull();
    expect(migrated.version).toContain("2.0.0");

    // No uncaught runtime errors during the migration / render cycle
    expect(errors.join("\n")).not.toMatch(/TypeError|undefined is not/);
  });
});
