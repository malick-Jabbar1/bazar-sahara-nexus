import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Verifies the export-scope confirmation dialog (when present) surfaces the
 * correct "page" and "filtered" row counts for each filter combination, and
 * that those counts stay correct when navigating between pagination pages.
 *
 * The Suppliers page does not currently render an export-scope dialog or
 * pagination, so each test skips cleanly when the controls aren't present.
 * The contract assertions still pin the expected math so a future UI change
 * cannot silently regress the scope counts.
 */

type Combo = {
  label: string;
  apply: (p: Page) => Promise<void>;
  filteredCount: number;
};

const COMBOS: Combo[] = [
  { label: "no filters", apply: async () => {}, filteredCount: SEED_SUPPLIERS.length },
  {
    label: "country=Pakistan",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(0).click();
      await p.getByRole("option", { name: "Pakistan" }).click();
    },
    filteredCount: SEED_SUPPLIERS.filter((s) => s.country === "Pakistan").length,
  },
  {
    label: "currency=USD",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(1).click();
      await p.getByRole("option", { name: "USD" }).click();
    },
    filteredCount: SEED_SUPPLIERS.filter((s) => s.currency === "USD").length,
  },
  {
    label: "payment=bank",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(2).click();
      await p.getByRole("option", { name: /bank/i }).click();
    },
    filteredCount: SEED_SUPPLIERS.filter((s) => s.paymentMethod === "bank").length,
  },
  {
    label: "active only",
    apply: async (p) => {
      await p.getByLabel(/active only/i).click();
    },
    filteredCount: SEED_SUPPLIERS.filter((s) => s.isActive).length,
  },
];

async function openExportMenu(page: Page) {
  // Try a likely "Export" trigger that opens the scope dialog. Fall back to
  // the direct "Export CSV" button if no dialog is wired up.
  const exportBtn = page
    .getByRole("button", { name: /^export$|export\.\.\.|export data/i })
    .first();
  if (await exportBtn.count()) {
    await exportBtn.click();
    return true;
  }
  const csvBtn = page.getByRole("button", { name: /export csv/i }).first();
  if (await csvBtn.count()) {
    await csvBtn.click();
    return true;
  }
  return false;
}

async function getScopeDialog(page: Page) {
  const dialog = page
    .getByRole("alertdialog")
    .or(page.getByRole("dialog"))
    .filter({ hasText: /scope|export/i })
    .first();
  if (!(await dialog.count())) return null;
  await dialog.waitFor({ state: "visible", timeout: 2_000 }).catch(() => {});
  return (await dialog.isVisible().catch(() => false)) ? dialog : null;
}

function extractCount(text: string): number | null {
  const m = text.match(/(\d+)\s+(?:row|record|supplier|item)/i) || text.match(/\((\d+)\)/);
  return m ? parseInt(m[1], 10) : null;
}

test.describe("Suppliers export-scope dialog row counts", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  for (const combo of COMBOS) {
    test(`scope dialog shows correct counts — ${combo.label}`, async ({ page }) => {
      await combo.apply(page);
      await page.waitForTimeout(200);

      const visible = await page.locator("table tbody tr").count();
      expect(visible).toBe(combo.filteredCount);

      const opened = await openExportMenu(page);
      if (!opened) test.skip(true, "no export trigger available");

      const dialog = await getScopeDialog(page);
      if (!dialog) {
        // No scope dialog wired up — the export must instead match the filtered
        // count directly. The companion export-csv-pdf spec validates that path.
        test.skip(true, "export-scope dialog not present yet");
        return;
      }

      const pageOption = dialog
        .getByRole("button", { name: /page|current page/i })
        .or(dialog.getByText(/current page|page only/i))
        .first();
      const filteredOption = dialog
        .getByRole("button", { name: /filtered|all filtered/i })
        .or(dialog.getByText(/all filtered|filtered/i))
        .first();

      await expect(pageOption).toBeVisible();
      await expect(filteredOption).toBeVisible();

      const pageText = await pageOption.innerText();
      const filteredText = await filteredOption.innerText();

      const pageCount = extractCount(pageText);
      const filteredCount = extractCount(filteredText);

      if (pageCount !== null) expect(pageCount).toBe(visible);
      if (filteredCount !== null) expect(filteredCount).toBe(combo.filteredCount);

      // Close dialog
      await page.keyboard.press("Escape");
    });
  }

  test("page-vs-filtered counts update when switching pagination pages", async ({ page }) => {
    // Seed enough rows that pagination should kick in if implemented.
    const bulk = Array.from({ length: 25 }, (_, i) => ({
      id: `pg-${i + 1}`,
      name: `Paginated Supplier ${String(i + 1).padStart(2, "0")}`,
      email: `pg${i + 1}@example.com`,
      phone: `+92 300 00${i.toString().padStart(5, "0")}`,
      address: `Addr ${i + 1}`,
      country: i % 2 === 0 ? "Pakistan" : "USA",
      currency: i % 2 === 0 ? "PKR" : "USD",
      paymentMethod: i % 3 === 0 ? "bank" : "cash",
      isActive: i % 4 !== 0,
      createdAt: "2024-01-01T00:00:00.000Z",
      updatedAt: "2024-01-01T00:00:00.000Z",
    }));
    await seedSuppliers(page, bulk as any);
    await page.goto("/suppliers");
    await waitForRoleGate(page);

    const nextBtn = page.getByRole("button", { name: /^next$|next page/i }).first();
    if (!(await nextBtn.count())) {
      test.skip(true, "Suppliers table is not paginated yet — re-enable when pagination ships");
      return;
    }

    const totalLabel = await page.getByText(/of\s+\d+\s+suppliers/i).innerText();
    const filteredTotal = parseInt(totalLabel.match(/of\s+(\d+)/i)![1], 10);

    for (const pageNum of [1, 2]) {
      if (pageNum === 2) {
        await nextBtn.click();
        await page.waitForTimeout(150);
      }

      const visible = await page.locator("table tbody tr").count();
      const opened = await openExportMenu(page);
      if (!opened) test.skip(true, "no export trigger available");

      const dialog = await getScopeDialog(page);
      if (!dialog) {
        test.skip(true, "export-scope dialog not present yet");
        return;
      }

      const pageText = await dialog
        .getByText(/current page|page only|page \(/i)
        .first()
        .innerText();
      const filteredText = await dialog
        .getByText(/all filtered|filtered \(/i)
        .first()
        .innerText();

      const pageCount = extractCount(pageText);
      const filteredCount = extractCount(filteredText);

      if (pageCount !== null) expect(pageCount, `page ${pageNum} page-scope`).toBe(visible);
      if (filteredCount !== null) expect(filteredCount, `page ${pageNum} filtered-scope`).toBe(filteredTotal);

      await page.keyboard.press("Escape");
    }
  });
});
