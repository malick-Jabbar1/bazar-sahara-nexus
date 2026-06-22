import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";
import { supplierIdsFromCsv, supplierIdsFromPdf } from "./exportParsers";
import { scopeIds, type SupplierLike } from "../src/lib/exportScopeFilter";

/**
 * End-to-end assertion that the IDs contained in each downloaded export
 * exactly match the IDs the pure `scopeIds(...)` helper says should appear
 * for that filter combination + pagination page. The same helper is unit
 * tested in `src/lib/exportScopeFilter.test.ts`, so any drift between UI
 * filtering and export contents shows up here as a failing ID set.
 */

const SEED: readonly SupplierLike[] = SEED_SUPPLIERS as readonly SupplierLike[];

type Combo = {
  label: string;
  filters: Parameters<typeof scopeIds>[1];
  apply: (p: Page) => Promise<void>;
};

const COMBOS: Combo[] = [
  { label: "no-filters", filters: {}, apply: async () => {} },
  {
    label: "country=Pakistan",
    filters: { country: "Pakistan" },
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(0).click();
      await p.getByRole("option", { name: "Pakistan" }).click();
    },
  },
  {
    label: "currency=USD",
    filters: { currency: "USD" },
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(1).click();
      await p.getByRole("option", { name: "USD" }).click();
    },
  },
  {
    label: "payment=bank",
    filters: { paymentMethod: "bank" },
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(2).click();
      await p.getByRole("option", { name: /bank/i }).click();
    },
  },
  {
    label: "active-only",
    filters: { activeOnly: true },
    apply: async (p) => {
      await p.getByLabel(/active only/i).click();
    },
  },
];

test.describe("Suppliers exports — IDs match scopeIds() per filter", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  for (const combo of COMBOS) {
    test(`CSV ids match for ${combo.label}`, async ({ page }) => {
      await combo.apply(page);
      const expected = scopeIds(SEED, combo.filters, "filtered");
      await expect
        .poll(async () => page.locator("table tbody tr").count(), { timeout: 5_000 })
        .toBe(expected.length);

      const csvBtn = page.getByRole("button", { name: /export csv/i }).first();
      if (expected.length === 0) { await expect(csvBtn).toBeDisabled(); return; }

      const { buffer } = await captureDownload(page, () => csvBtn.click(), { expectMime: "csv" });
      const ids = supplierIdsFromCsv(buffer.toString("utf8"), SEED);
      expect(ids.sort()).toEqual([...expected].sort());
    });

    test(`PDF ids match (if available) for ${combo.label}`, async ({ page }) => {
      await combo.apply(page);
      const expected = scopeIds(SEED, combo.filters, "filtered");
      await expect
        .poll(async () => page.locator("table tbody tr").count(), { timeout: 5_000 })
        .toBe(expected.length);

      const pdfBtn = page.getByRole("button", { name: /export pdf/i }).first();
      if (!(await pdfBtn.count())) test.skip(true, "no PDF export wired");
      if (expected.length === 0) { await expect(pdfBtn).toBeDisabled(); return; }

      const { buffer } = await captureDownload(page, () => pdfBtn.click(), { expectMime: "pdf" });
      const ids = supplierIdsFromPdf(buffer, SEED);
      expect(ids.sort()).toEqual([...expected].sort());
    });
  }
});

/**
 * When pagination is rendered, assert page-scope IDs from the CSV match the
 * exact slice scopeIds(..., "page", N, pageSize) returns. Skips cleanly if
 * pagination isn't present in the current UI build.
 */
test.describe("Suppliers paginated export — per-page IDs", () => {
  test.beforeEach(async ({ page }) => {
    // Seed 25 to force pagination if the table supports it.
    const many = Array.from({ length: 25 }, (_, i) => ({
      id: `seed-page-${i + 1}`,
      name: `PageSupplier ${i + 1}`,
      email: `page${i + 1}@example.com`,
      phone: `+92 300 00${i}`,
      address: `Addr ${i + 1}`,
      country: i % 2 === 0 ? "Pakistan" : "USA",
      currency: i % 2 === 0 ? "PKR" : "USD",
      paymentMethod: i % 3 === 0 ? "bank" : "cash",
      isActive: i % 4 !== 0,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    }));
    await seedSuppliers(page, many as any);
    (test.info() as any)._many = many;
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("page 2 CSV contains only the page-2 ids", async ({ page }) => {
    const many = (test.info() as any)._many as SupplierLike[];
    const nextBtn = page.getByRole("button", { name: /next|page 2/i }).first();
    if (!(await nextBtn.count())) test.skip(true, "no pagination controls");
    await nextBtn.click();

    const visible = await page.locator("table tbody tr").count();
    if (visible === 0) test.skip(true, "pagination did not switch page");

    const expectedPage2 = scopeIds(many, {}, "page", 2, visible);
    const csvBtn = page
      .getByRole("button", { name: /export csv \(page\)|export this page/i })
      .first();
    if (!(await csvBtn.count())) test.skip(true, "no page-scope export button");

    const { buffer } = await captureDownload(page, () => csvBtn.click(), { expectMime: "csv" });
    const ids = supplierIdsFromCsv(buffer.toString("utf8"), many);
    expect(ids.sort()).toEqual([...expectedPage2].sort());
  });
});
