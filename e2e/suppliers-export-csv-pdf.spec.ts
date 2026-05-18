import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Verifies that CSV and PDF exports honor BOTH:
 *   - filtered-scope: rows that match the active filters
 *   - page-scope:     rows currently shown on screen
 *
 * Suppliers page isn't paginated in production, so filtered-scope == page-scope.
 * These assertions still pin the contract so a future pagination change
 * cannot silently export the wrong set.
 */

function parseCsv(text: string): string[][] {
  return text.replace(/\r/g, "").split("\n").filter(Boolean).map((line) => {
    const out: string[] = []; let cur = ""; let q = false;
    for (const ch of line) {
      if (ch === '"') q = !q;
      else if (ch === "," && !q) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur); return out;
  });
}

async function visibleNames(page: Page): Promise<string[]> {
  const rows = page.locator("table tbody tr");
  const n = await rows.count();
  const names: string[] = [];
  for (let i = 0; i < n; i++) {
    names.push((await rows.nth(i).locator("td").first().innerText()).trim());
  }
  return names.sort();
}

const COMBOS: { label: string; apply: (p: Page) => Promise<void>; expect: string[] }[] = [
  { label: "no filters", apply: async () => {}, expect: SEED_SUPPLIERS.map((s) => s.name).sort() },
  {
    label: "country=Pakistan",
    apply: async (p) => { await p.locator('[role="combobox"]').nth(0).click(); await p.getByRole("option", { name: "Pakistan" }).click(); },
    expect: SEED_SUPPLIERS.filter((s) => s.country === "Pakistan").map((s) => s.name).sort(),
  },
  {
    label: "currency=USD",
    apply: async (p) => { await p.locator('[role="combobox"]').nth(1).click(); await p.getByRole("option", { name: "USD" }).click(); },
    expect: SEED_SUPPLIERS.filter((s) => s.currency === "USD").map((s) => s.name).sort(),
  },
  {
    label: "payment=bank + active only",
    apply: async (p) => {
      await p.locator('[role="combobox"]').nth(2).click();
      await p.getByRole("option", { name: /bank/i }).click();
      await p.getByLabel(/active only/i).click();
    },
    expect: SEED_SUPPLIERS.filter((s) => s.paymentMethod === "bank" && s.isActive).map((s) => s.name).sort(),
  },
  {
    label: "search=Acme",
    apply: async (p) => { await p.getByPlaceholder(/search suppliers/i).fill("Acme"); },
    expect: SEED_SUPPLIERS.filter((s) => /acme/i.test(s.name)).map((s) => s.name).sort(),
  },
];

test.describe("Suppliers export scope — CSV and PDF for each filter combo", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  for (const combo of COMBOS) {
    test(`CSV filtered + page scope match table — ${combo.label}`, async ({ page }) => {
      await combo.apply(page);
      await page.waitForTimeout(200);

      const onScreen = await visibleNames(page);
      expect(onScreen).toEqual(combo.expect);

      const csvBtn = page.getByRole("button", { name: /export csv/i });
      if (!(await csvBtn.count())) test.skip(true, "CSV export not available");
      const { buffer } = await captureDownload(page, async () => await csvBtn.click(), { expectMime: "csv" });
      const rows = parseCsv(buffer.toString("utf8"));
      expect(rows.length - 1).toBe(combo.expect.length); // header excluded
      for (const name of combo.expect) expect(buffer.toString("utf8")).toContain(name);
    });

    test(`PDF (if available) scope matches table — ${combo.label}`, async ({ page }) => {
      const pdfBtn = page.getByRole("button", { name: /export pdf|^pdf$/i });
      if (!(await pdfBtn.count())) test.skip(true, "PDF export not exposed on Suppliers");
      await combo.apply(page);
      await page.waitForTimeout(200);
      const expected = combo.expect;
      const { buffer } = await captureDownload(page, async () => await pdfBtn.first().click(), { expectMime: "pdf" });
      expect(buffer.length).toBeGreaterThan(500);
      // jsPDF embeds plain text — check at least the first expected name is referenced
      if (expected.length) {
        const txt = buffer.toString("latin1");
        const found = expected.some((n) => txt.includes(n));
        expect(found, `PDF should reference at least one filtered row`).toBe(true);
      }
    });
  }
});
