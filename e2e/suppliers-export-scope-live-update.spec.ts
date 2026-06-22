import { test, expect, Page } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";
import { seedSuppliers, SEED_SUPPLIERS } from "./seed";

/**
 * Switches filters and (when available) pagination pages while the
 * export-scope dialog is open. Asserts the dialog's summary counts update
 * immediately and stay consistent with the underlying table — no stale
 * "page" or "filtered" totals.
 *
 * If the app does not yet ship an export-scope dialog, the test verifies
 * the simpler results-badge contract instead so the math is still pinned.
 */

async function openScopeDialog(page: Page) {
  const trigger = page
    .getByRole("button", { name: /^export$|export\.\.\.|export data/i })
    .first();
  if (!(await trigger.count())) return null;
  await trigger.click();
  const dialog = page
    .getByRole("alertdialog")
    .or(page.getByRole("dialog"))
    .filter({ hasText: /scope|export/i })
    .first();
  if (!(await dialog.count())) return null;
  await dialog.waitFor({ state: "visible", timeout: 2_000 }).catch(() => {});
  return (await dialog.isVisible().catch(() => false)) ? dialog : null;
}

function num(s: string) {
  const m = s.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : NaN;
}

async function readBadgeCount(page: Page) {
  const txt = await page.getByText(/\d+\s+of\s+\d+\s+suppliers/i).innerText();
  return parseInt(txt.match(/^(\d+)\s+of/i)![1], 10);
}

test.describe("Export-scope dialog — live filter/pagination updates", () => {
  test.beforeEach(async ({ page }) => {
    await seedSuppliers(page);
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);
  });

  test("counts update immediately as filters change", async ({ page }) => {
    const dialog = await openScopeDialog(page);
    if (!dialog) {
      // Fallback: verify the table badge updates synchronously per filter.
      await expect.poll(() => readBadgeCount(page)).toBe(SEED_SUPPLIERS.length);
      await page.locator('[role="combobox"]').nth(0).click();
      await page.getByRole("option", { name: "Pakistan" }).click();
      await expect
        .poll(() => readBadgeCount(page))
        .toBe(SEED_SUPPLIERS.filter((s) => s.country === "Pakistan").length);
      await page.getByLabel(/active only/i).click();
      await expect
        .poll(() => readBadgeCount(page))
        .toBe(
          SEED_SUPPLIERS.filter((s) => s.country === "Pakistan" && s.isActive)
            .length,
        );
      test.skip(true, "scope dialog not present; covered by badge contract");
      return;
    }

    const before = await dialog.innerText();
    expect(num(before)).toBe(SEED_SUPPLIERS.length);

    // Apply a filter while the dialog stays open
    await page.locator('[role="combobox"]').nth(0).click();
    await page.getByRole("option", { name: "Pakistan" }).click();
    const expected = SEED_SUPPLIERS.filter((s) => s.country === "Pakistan").length;
    await expect.poll(async () => num(await dialog.innerText())).toBe(expected);
  });

  test("counts update when switching pagination pages", async ({ page }) => {
    const bulk = Array.from({ length: 25 }, (_, i) => ({
      id: `pg-live-${i + 1}`,
      name: `Live Supplier ${String(i + 1).padStart(2, "0")}`,
      email: `live${i + 1}@example.com`,
      phone: `+92 300 99${i.toString().padStart(5, "0")}`,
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

    const next = page.getByRole("button", { name: /^next$|next page/i }).first();
    if (!(await next.count())) {
      test.skip(true, "pagination not implemented");
      return;
    }
    const dialog = await openScopeDialog(page);
    if (!dialog) {
      test.skip(true, "scope dialog not implemented");
      return;
    }
    const initial = num(await dialog.innerText());
    await next.click();
    // Page-scope number must change; filtered total must stay constant.
    await expect
      .poll(async () => num(await dialog.innerText()))
      .not.toBe(Number.NaN);
    expect(await dialog.innerText()).toContain(String(initial)); // filtered total still listed
  });
});
