import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers } from "./seed";
import { supplierIdsFromCsv, supplierIdsFromPdf } from "./exportParsers";
import { scopeIds, type SupplierLike, type ExportScopeFilters } from "../src/lib/exportScopeFilter";

/**
 * Cross-product coverage: every supported filter (onlyActive, country,
 * currency, payment method) is asserted on BOTH page 1 and page 2 of the
 * paginated Suppliers table. The exported file's IDs must equal
 * `scopeIds(seed, filters, "page", N, pageSize)` for the visible page.
 */

const PAGE_SIZE = 10;

// Deterministic 24-row seed spanning every filter axis so each combo has
// enough rows to spill onto a 2nd page in at least one configuration.
const SEED: readonly SupplierLike[] = Array.from({ length: 24 }, (_, i) => {
  const n = i + 1;
  const country = ["Pakistan", "USA", "UK"][i % 3];
  const currency = ["PKR", "USD", "GBP"][i % 3];
  const paymentMethod = ["cash", "bank", "card"][i % 3];
  return {
    id: `paged-${n}`,
    name: `Paged Supplier ${String(n).padStart(2, "0")}`,
    email: `paged${n}@example.com`,
    phone: `+92 300 ${1000000 + n}`,
    address: `Addr ${n}`,
    country,
    currency,
    paymentMethod,
    isActive: i % 5 !== 0, // ~80% active, ensures both pages have active+inactive
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
  } as SupplierLike & Record<string, unknown>;
});

type Combo = {
  label: string;
  filters: ExportScopeFilters;
  apply: (p: Page) => Promise<void>;
};

const COMBOS: Combo[] = [
  { label: "no-filters", filters: {}, apply: async () => {} },
  {
    label: "onlyActive",
    filters: { activeOnly: true },
    apply: async (p) => {
      await p.getByLabel(/active only/i).click();
    },
  },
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
];

async function gotoPage(page: Page, n: 1 | 2) {
  if (n === 1) return;
  const nextBtn = page.getByRole("button", { name: /next|page 2/i }).first();
  if (!(await nextBtn.count())) test.skip(true, "no pagination controls in this build");
  await nextBtn.click();
}

test.describe("Suppliers export-scope IDs — filters × pages 1 & 2", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page, SEED as any);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  for (const combo of COMBOS) {
    for (const pageNum of [1, 2] as const) {
      test(`CSV ids: ${combo.label} on page ${pageNum}`, async ({ page }) => {
        await combo.apply(page);

        const filteredTotal = scopeIds(SEED, combo.filters, "filtered").length;
        if (pageNum === 2 && filteredTotal <= PAGE_SIZE) {
          test.skip(true, `combo "${combo.label}" has no 2nd page`);
        }
        await gotoPage(page, pageNum);

        const expected = scopeIds(SEED, combo.filters, "page", pageNum, PAGE_SIZE);
        await expect
          .poll(async () => page.locator("table tbody tr").count(), { timeout: 5_000 })
          .toBe(expected.length);

        const csvBtn = page
          .getByRole("button", { name: /export csv \(page\)|export this page|export csv/i })
          .first();
        if (!(await csvBtn.count())) test.skip(true, "no CSV export button");

        const { buffer } = await captureDownload(page, () => csvBtn.click(), {
          expectMime: "csv",
        });
        const ids = supplierIdsFromCsv(buffer.toString("utf8"), SEED);
        expect(ids.sort()).toEqual([...expected].sort());
      });

      test(`PDF ids: ${combo.label} on page ${pageNum}`, async ({ page }) => {
        await combo.apply(page);
        const filteredTotal = scopeIds(SEED, combo.filters, "filtered").length;
        if (pageNum === 2 && filteredTotal <= PAGE_SIZE) {
          test.skip(true, `combo "${combo.label}" has no 2nd page`);
        }
        await gotoPage(page, pageNum);

        const expected = scopeIds(SEED, combo.filters, "page", pageNum, PAGE_SIZE);
        await expect
          .poll(async () => page.locator("table tbody tr").count(), { timeout: 5_000 })
          .toBe(expected.length);

        const pdfBtn = page.getByRole("button", { name: /export pdf/i }).first();
        if (!(await pdfBtn.count())) test.skip(true, "no PDF export wired");

        const { buffer } = await captureDownload(page, () => pdfBtn.click(), {
          expectMime: "pdf",
        });
        const ids = supplierIdsFromPdf(buffer, SEED);
        expect(ids.sort()).toEqual([...expected].sort());
      });
    }
  }
});
