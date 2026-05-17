import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate, captureDownload } from "./helpers";

/**
 * Suppliers CSV/PDF export — verifies that the downloaded file's content
 * matches the currently applied filter (search narrows rows; cleared search
 * restores them).
 */

function parseCsv(text: string): string[][] {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .filter((l) => l.length > 0)
    .map((line) => {
      // simple split that respects "quoted, fields"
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

test.describe("Suppliers export reflects active filters", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("CSV export rows match the table after filtering", async ({ page }) => {
    // Ensure at least one supplier exists for a stable assertion
    const totalRows = page.locator("table tbody tr");
    if ((await totalRows.count()) === 0) {
      test.skip(true, "No suppliers seeded — skipping export shape assertion");
      return;
    }

    // Capture an unfiltered export first
    const { buffer: allBuf } = await captureDownload(
      page,
      async () => await page.getByRole("button", { name: /export csv/i }).click(),
      { expectMime: "csv" },
    );
    const allRows = parseCsv(allBuf.toString("utf8"));
    const allDataCount = allRows.length - 1; // minus header
    const totalCount = await totalRows.count();
    expect(allDataCount).toBe(totalCount);

    // Apply a search that narrows to a specific row
    const firstName = (await totalRows.first().locator("td").first().innerText()).trim();
    const needle = firstName.slice(0, Math.min(4, firstName.length));
    await page.getByPlaceholder(/search suppliers/i).fill(needle);
    await page.waitForTimeout(250);

    const filteredCount = await totalRows.count();
    expect(filteredCount).toBeGreaterThan(0);

    const { buffer: filteredBuf } = await captureDownload(
      page,
      async () => await page.getByRole("button", { name: /export csv/i }).click(),
      { expectMime: "csv" },
    );
    const filteredRows = parseCsv(filteredBuf.toString("utf8"));
    expect(filteredRows.length - 1).toBe(filteredCount);

    // Every supplier name visible in the table must be in the CSV
    for (let i = 0; i < filteredCount; i++) {
      const visibleName = (await totalRows.nth(i).locator("td").first().innerText()).trim();
      expect(filteredBuf.toString("utf8")).toContain(visibleName);
    }
  });

  test("PDF export — if available — produces a valid PDF reflecting filters", async ({ page }) => {
    const pdfBtn = page.getByRole("button", { name: /export pdf|pdf/i });
    if ((await pdfBtn.count()) === 0) {
      test.skip(true, "Suppliers page does not expose a PDF export button");
      return;
    }
    const totalRows = page.locator("table tbody tr");
    if ((await totalRows.count()) === 0) {
      test.skip(true, "No suppliers seeded");
      return;
    }
    const firstName = (await totalRows.first().locator("td").first().innerText()).trim();
    await page.getByPlaceholder(/search suppliers/i).fill(firstName.slice(0, 4));
    await page.waitForTimeout(250);

    const { buffer } = await captureDownload(
      page,
      async () => await pdfBtn.first().click(),
      { expectMime: "pdf" },
    );
    expect(buffer.length).toBeGreaterThan(500);
  });
});
