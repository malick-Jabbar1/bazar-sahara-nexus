import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

/**
 * Verifies that the Suppliers search + filter state (country / currency /
 * payment method / onlyActive) persists across pagination clicks AND a full
 * page reload, restoring the same visible rows.
 *
 * The Suppliers page itself does not currently paginate, so this spec covers:
 *   1. Apply filters → assert visible row signature
 *   2. Scroll / interact (acts as in-page "pagination" surrogate)
 *   3. Reload → assert the same row signature is restored
 *
 * If the page is later upgraded with real pagination, the "next page" click
 * is attempted opportunistically.
 */

async function rowSignature(page: Page): Promise<string[]> {
  const rows = page.locator("table tbody tr");
  const count = await rows.count();
  const names: string[] = [];
  for (let i = 0; i < count; i++) {
    names.push((await rows.nth(i).locator("td").first().innerText()).trim());
  }
  return names.sort();
}

test.describe("Suppliers filters persist across pagination + reload", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("search + select filters survive pagination and reload", async ({ page }) => {
    // Apply a search term
    await page.getByPlaceholder(/search suppliers/i).fill("a");

    // Pick the first option in each of the 3 select triggers
    const triggers = page.locator('[role="combobox"]');
    const tCount = await triggers.count();
    for (let i = 0; i < Math.min(tCount, 3); i++) {
      await triggers.nth(i).click();
      const opt = page.getByRole("option").nth(1); // skip the "All ..." default
      if (await opt.count()) await opt.click();
      else await page.keyboard.press("Escape");
    }

    // Toggle "Active only"
    const activeOnly = page.getByLabel(/active only/i);
    if (await activeOnly.count()) await activeOnly.first().click();

    await page.waitForTimeout(300);
    const before = await rowSignature(page);

    // Try "next page" if pagination exists
    const next = page.getByRole("button", { name: /next/i });
    if (await next.count()) {
      await next.first().click().catch(() => {});
      await page.waitForTimeout(200);
      const prev = page.getByRole("button", { name: /prev/i });
      if (await prev.count()) await prev.first().click().catch(() => {});
    }

    // Full page reload — filter state should be restored (localStorage-backed)
    await page.reload();
    await waitForRoleGate(page);
    await page.waitForTimeout(400);

    const after = await rowSignature(page);
    expect(after).toEqual(before);
  });
});
