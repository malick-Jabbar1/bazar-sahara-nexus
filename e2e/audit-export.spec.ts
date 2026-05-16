import { test, expect, Download } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import fs from "node:fs/promises";

async function gotoAuditLog(page: import("@playwright/test").Page) {
  await page.goto("/admin");
  await waitForRoleGate(page);
  const tab = page.getByRole("tab", { name: /audit log/i });
  if (await tab.isVisible().catch(() => false)) await tab.click();
}

async function countRows(page: import("@playwright/test").Page) {
  // "Showing X-Y of Z" label exposes both visible (page) and total (filtered) counts.
  const label = page.locator("text=/showing\\s+\\d+\\s*[-–]\\s*\\d+\\s+of\\s+\\d+/i").first();
  await label.waitFor({ state: "visible", timeout: 5_000 }).catch(() => {});
  const text = (await label.textContent()) || "";
  const m = text.match(/showing\s+(\d+)\s*[-–]\s*(\d+)\s+of\s+(\d+)/i);
  if (!m) return { pageRows: 0, total: 0 };
  const [, from, to, total] = m;
  return { pageRows: Number(to) - Number(from) + 1, total: Number(total) };
}

async function readCSV(download: Download) {
  const p = await download.path();
  const buf = await fs.readFile(p!);
  const lines = buf.toString("utf8").split(/\r?\n/).filter(Boolean);
  return { lines, rows: Math.max(0, lines.length - 1) /* minus header */ };
}

test.describe("Audit log export-scope confirmation", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await gotoAuditLog(page);
  });

  test("filtered CSV export count matches total filtered rows", async ({ page }) => {
    const { total } = await countRows(page);
    test.skip(total === 0, "No audit entries available");

    await page.getByRole("button", { name: /^export csv$/i }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/filtered/i);
    await expect(dialog).toContainText(String(total));

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: /download|confirm|export/i }).click(),
    ]);
    const { rows } = await readCSV(download);
    expect(rows).toBe(total);
  });

  test("page CSV export count matches visible page rows", async ({ page }) => {
    const { pageRows, total } = await countRows(page);
    test.skip(total === 0, "No audit entries available");

    await page.getByRole("button", { name: /^page csv$/i }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(/page/i);

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: /download|confirm|export/i }).click(),
    ]);
    const { rows } = await readCSV(download);
    expect(rows).toBe(pageRows);
  });

  test("filtered PDF export downloads a valid PDF", async ({ page }) => {
    const { total } = await countRows(page);
    test.skip(total === 0, "No audit entries available");

    await page.getByRole("button", { name: /^export pdf$/i }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(String(total));

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: /download|confirm|export/i }).click(),
    ]);
    const p = await download.path();
    const buf = await fs.readFile(p!);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(buf.toString("latin1")).toContain("Audit Log Report");
  });

  test("page PDF export downloads a valid PDF", async ({ page }) => {
    const { total } = await countRows(page);
    test.skip(total === 0, "No audit entries available");

    await page.getByRole("button", { name: /^page pdf$/i }).click();
    const dialog = page.getByRole("alertdialog");
    await expect(dialog).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      dialog.getByRole("button", { name: /download|confirm|export/i }).click(),
    ]);
    const p = await download.path();
    const buf = await fs.readFile(p!);
    expect(buf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
