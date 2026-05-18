import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers } from "./seed";

/**
 * Paginated export-scope dialog assertions.
 *
 * The current Suppliers page is not paginated, so this spec seeds a large set
 * (25 rows) and tries to drive pagination if controls render. When pagination
 * is present, we verify:
 *   - "Page" scope export rows == rows on the current page
 *   - "Filtered" scope export rows == total filtered rows
 *   - Both assertions hold for page 1 AND page 2
 * When pagination is NOT present, the spec is skipped cleanly so it can be
 * re-enabled the moment the UI ships paging.
 */

function manyRows(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    id: `bulk-${i + 1}`,
    name: `Bulk Supplier ${String(i + 1).padStart(2, "0")}`,
    email: `bulk${i + 1}@example.com`,
    phone: `+92 300 00${i.toString().padStart(5, "0")}`,
    address: `Addr ${i + 1}`,
    country: i % 2 === 0 ? "Pakistan" : "USA",
    currency: i % 2 === 0 ? "PKR" : "USD",
    paymentMethod: i % 3 === 0 ? "bank" : "cash",
    isActive: i % 4 !== 0,
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  }));
}

function parseCsv(text: string) {
  return text.replace(/\r/g, "").split("\n").filter(Boolean);
}

async function hasPagination(page: Page) {
  const next = page.getByRole("button", { name: /^next$|next page/i });
  return (await next.count()) > 0;
}

async function chooseScope(page: Page, scope: "page" | "filtered") {
  // The export-scope confirm dialog (when present) offers two choices.
  const dialog = page.getByRole("alertdialog").or(page.getByRole("dialog"));
  if (!(await dialog.count())) return false;
  const label = scope === "page" ? /current page|page only|page export/i : /all filtered|filtered|export all/i;
  const btn = dialog.getByRole("button", { name: label });
  if (!(await btn.count())) return false;
  await btn.first().click();
  return true;
}

test.describe("Suppliers paginated export scope", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page, manyRows(25) as any);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("page-scope vs filtered-scope rows match per pagination page", async ({ page }) => {
    if (!(await hasPagination(page))) {
      test.skip(true, "Suppliers table is not paginated yet — re-enable when pagination ships");
      return;
    }

    const totalRowsLabel = await page.getByText(/of\s+\d+\s+suppliers/i).innerText();
    const filteredTotal = parseInt(totalRowsLabel.match(/of\s+(\d+)/i)![1], 10);

    for (const pageNum of [1, 2]) {
      if (pageNum === 2) await page.getByRole("button", { name: /^next$|next page/i }).first().click();
      await page.waitForTimeout(150);

      const visible = await page.locator("table tbody tr").count();

      // Page-scope export
      const { buffer: pageBuf } = await captureDownload(page, async () => {
        await page.getByRole("button", { name: /export csv/i }).click();
        await chooseScope(page, "page");
      }, { expectMime: "csv" });
      expect(parseCsv(pageBuf.toString("utf8")).length - 1).toBe(visible);

      // Filtered-scope export
      const { buffer: allBuf } = await captureDownload(page, async () => {
        await page.getByRole("button", { name: /export csv/i }).click();
        await chooseScope(page, "filtered");
      }, { expectMime: "csv" });
      expect(parseCsv(allBuf.toString("utf8")).length - 1).toBe(filteredTotal);
    }
  });
});
