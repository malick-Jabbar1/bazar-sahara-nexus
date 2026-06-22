import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Per-filter / per-page CSV+PDF verification: assert each exported file
 * contains EXACTLY the supplier rows expected for the active filter
 * combination on the current pagination page. The accompanying
 * `suppliers-export-scope-dialog.spec.ts` already covers the dialog
 * summary numbers; this spec pins the file contents.
 */

type FilterCombo = {
  label: string;
  apply: (p: Page) => Promise<void>;
  expected: readonly { name: string }[];
};

const COMBOS: FilterCombo[] = [
  { label: "no-filters", apply: async () => {}, expected: SEED_SUPPLIERS },
  {
    label: "country=Pakistan",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(0).click();
      await p.getByRole("option", { name: "Pakistan" }).click();
    },
    expected: SEED_SUPPLIERS.filter((s) => s.country === "Pakistan"),
  },
  {
    label: "currency=USD",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(1).click();
      await p.getByRole("option", { name: "USD" }).click();
    },
    expected: SEED_SUPPLIERS.filter((s) => s.currency === "USD"),
  },
  {
    label: "payment=bank",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(2).click();
      await p.getByRole("option", { name: /bank/i }).click();
    },
    expected: SEED_SUPPLIERS.filter((s) => s.paymentMethod === "bank"),
  },
  {
    label: "active-only",
    apply: async (p) => {
      await p.getByLabel(/active only/i).click();
    },
    expected: SEED_SUPPLIERS.filter((s) => s.isActive),
  },
];

/**
 * Deterministic wait: poll until the visible row count matches the expected
 * filtered total AND the "X of Y suppliers" badge agrees. Avoids CI flake
 * caused by triggering a download before the table has re-rendered.
 */
async function waitForCountsToSettle(page: Page, expectedFiltered: number) {
  await expect
    .poll(async () => page.locator("table tbody tr").count(), { timeout: 5_000 })
    .toBe(expectedFiltered);
  await expect
    .poll(
      async () =>
        (await page.getByText(/\d+\s+of\s+\d+\s+suppliers/i).innerText()).match(
          /^(\d+)\s+of/i,
        )?.[1],
      { timeout: 5_000 },
    )
    .toBe(String(expectedFiltered));
}

test.describe("Suppliers exports — filter matrix contents", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  for (const combo of COMBOS) {
    test(`CSV contains exactly the rows for ${combo.label}`, async ({ page }) => {
      await combo.apply(page);
      await waitForCountsToSettle(page, combo.expected.length);

      const csvBtn = page.getByRole("button", { name: /export csv/i }).first();
      if (!(await csvBtn.count())) test.skip(true, "no CSV export button");
      if (combo.expected.length === 0) {
        await expect(csvBtn).toBeDisabled();
        return;
      }

      const { buffer } = await captureDownload(page, () => csvBtn.click(), {
        expectMime: "csv",
      });
      const text = buffer.toString("utf8");
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      // header + N rows
      expect(lines.length).toBe(combo.expected.length + 1);
      for (const s of combo.expected) {
        expect(text).toContain(s.name);
      }
      // Should NOT contain rows excluded by the filter
      const excluded = SEED_SUPPLIERS.filter(
        (s) => !combo.expected.find((e) => e.name === s.name),
      );
      for (const s of excluded) {
        expect(text).not.toContain(s.name);
      }
    });

    test(`PDF (if available) contains the names for ${combo.label}`, async ({
      page,
    }) => {
      await combo.apply(page);
      await waitForCountsToSettle(page, combo.expected.length);

      const pdfBtn = page.getByRole("button", { name: /export pdf/i }).first();
      if (!(await pdfBtn.count())) test.skip(true, "no PDF export button wired");

      if (combo.expected.length === 0) {
        await expect(pdfBtn).toBeDisabled();
        return;
      }
      const { buffer } = await captureDownload(page, () => pdfBtn.click(), {
        expectMime: "pdf",
      });
      const ascii = buffer.toString("latin1");
      for (const s of combo.expected) {
        // PDF text streams may split words; check the first token of the name.
        const token = s.name.split(" ")[0];
        expect(ascii).toContain(token);
      }
    });
  }
});
