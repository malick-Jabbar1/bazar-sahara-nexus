import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Verifies CSV exports across multiple filter combinations match the table
 * row counts. Uses a known seed so totals are deterministic.
 *
 * The Suppliers page exports the *currently filtered* set (page-scope and
 * filtered-scope are equivalent here because the page isn't paginated).
 */

function parseCsv(text: string): string[][] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.length > 0)
    .map((line) => {
      const out: string[] = [];
      let cur = "";
      let inQ = false;
      for (const ch of line) {
        if (ch === '"') inQ = !inQ;
        else if (ch === "," && !inQ) {
          out.push(cur);
          cur = "";
        } else cur += ch;
      }
      out.push(cur);
      return out;
    });
}

test.describe("Suppliers export scope per filter combination", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  const matrix = [
    {
      name: "no filters → all seeded rows",
      apply: async () => {},
      expectedNames: SEED_SUPPLIERS.map((s) => s.name),
    },
    {
      name: "country=Pakistan",
      apply: async (page: any) => {
        await page.locator('[role="combobox"]').nth(0).click();
        await page.getByRole("option", { name: "Pakistan" }).click();
      },
      expectedNames: SEED_SUPPLIERS.filter((s) => s.country === "Pakistan").map((s) => s.name),
    },
    {
      name: "currency=USD",
      apply: async (page: any) => {
        await page.locator('[role="combobox"]').nth(1).click();
        await page.getByRole("option", { name: "USD" }).click();
      },
      expectedNames: SEED_SUPPLIERS.filter((s) => s.currency === "USD").map((s) => s.name),
    },
    {
      name: "payment=bank",
      apply: async (page: any) => {
        await page.locator('[role="combobox"]').nth(2).click();
        await page.getByRole("option", { name: /bank/i }).click();
      },
      expectedNames: SEED_SUPPLIERS.filter((s) => s.paymentMethod === "bank").map((s) => s.name),
    },
    {
      name: "active only",
      apply: async (page: any) => {
        await page.getByLabel(/active only/i).click();
      },
      expectedNames: SEED_SUPPLIERS.filter((s) => s.isActive).map((s) => s.name),
    },
  ];

  for (const tc of matrix) {
    test(`CSV export — ${tc.name}`, async ({ page }) => {
      await tc.apply(page as any);
      await page.waitForTimeout(200);

      const rows = page.locator("table tbody tr");
      await expect(rows).toHaveCount(tc.expectedNames.length);

      const { buffer } = await captureDownload(
        page,
        async () => await page.getByRole("button", { name: /export csv/i }).click(),
        { expectMime: "csv" },
      );
      const parsed = parseCsv(buffer.toString("utf8"));
      // minus header
      expect(parsed.length - 1).toBe(tc.expectedNames.length);
      const csv = buffer.toString("utf8");
      for (const name of tc.expectedNames) expect(csv).toContain(name);
    });
  }
});
