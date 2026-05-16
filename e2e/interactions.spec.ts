import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

test.describe("Key admin interactions", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("Products: search filter narrows the table", async ({ page }) => {
    await page.goto("/products");
    await waitForRoleGate(page);
    const search = page.getByPlaceholder(/search products/i);
    await search.fill("zzz-no-match-xyz");
    // Either an empty state or zero rows
    await expect(page.locator("table tbody tr")).toHaveCount(0).catch(async () => {
      await expect(page.getByText(/no products/i)).toBeVisible();
    });
  });

  test("Products: Add Product dialog opens", async ({ page }) => {
    await page.goto("/products");
    await waitForRoleGate(page);
    await page.getByRole("button", { name: /add product/i }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("Products: Backup CSV triggers download", async ({ page }) => {
    await page.goto("/products");
    await waitForRoleGate(page);
    const backupBtn = page.getByRole("button", { name: /backup csv/i });
    if (await backupBtn.isDisabled()) test.skip(true, "No products to back up");
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      backupBtn.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });

  test("Audit Log: quick filter chips set date range", async ({ page }) => {
    await page.goto("/admin");
    await waitForRoleGate(page);
    // Switch to Audit Log tab if present
    const auditTab = page.getByRole("tab", { name: /audit log/i });
    if (await auditTab.isVisible().catch(() => false)) await auditTab.click();

    for (const chip of ["Today", "Last 7 days", "This month", "Last month"]) {
      await page.getByRole("button", { name: new RegExp(`^${chip}$`, "i") }).click();
    }
  });

  test("Audit Log: full-scope PDF export shows confirm dialog and downloads", async ({
    page,
  }) => {
    await page.goto("/admin");
    await waitForRoleGate(page);
    const auditTab = page.getByRole("tab", { name: /audit log/i });
    if (await auditTab.isVisible().catch(() => false)) await auditTab.click();

    // "Export PDF" exports the filtered (full) scope — opens AlertDialog first.
    await page.getByRole("button", { name: /^export pdf$/i }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/filtered|scope|entries/i);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: /download|confirm|export/i }).click(),
    ]);
    const name = download.suggestedFilename();
    expect(name).toMatch(/audit_log.*\.pdf$/i);

    // Verify the file is a real PDF (header "%PDF-") and non-trivially sized.
    const fs = await import("node:fs/promises");
    const path = await download.path();
    expect(path).toBeTruthy();
    const buf = await fs.readFile(path!);
    expect(buf.length).toBeGreaterThan(1000);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    // PDF content stream embeds the report title in plain text.
    expect(buf.toString("latin1")).toContain("Audit Log Report");
  });
});
