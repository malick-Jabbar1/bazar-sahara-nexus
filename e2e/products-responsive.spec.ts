import { test, expect } from "@playwright/test";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

const BTN_NAMES = [/export$/i, /inventory report/i, /import csv/i, /backup csv/i, /add product/i];

async function gotoProducts(page: import("@playwright/test").Page) {
  await page.goto("/products");
  await waitForRoleGate(page);
}

async function rowsOf(page: import("@playwright/test").Page) {
  // The header-action container is a flex row of buttons next to the page title.
  const container = page.locator("button", { hasText: /add product/i }).first().locator("..");
  const buttons = container.locator("button");
  const boxes = await Promise.all(
    (await buttons.all()).map(async (b) => (await b.boundingBox()) || null),
  );
  const tops = boxes.filter(Boolean).map((b) => Math.round(b!.y));
  return new Set(tops).size; // distinct y-positions == row count
}

test.describe("Products header responsive wrapping", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  test("desktop (1440): all action buttons visible", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await gotoProducts(page);
    for (const name of BTN_NAMES) {
      await expect(page.getByRole("button", { name })).toBeVisible();
    }
  });

  test("tablet (820): buttons wrap onto multiple rows, none clipped", async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await gotoProducts(page);
    for (const name of BTN_NAMES) {
      const btn = page.getByRole("button", { name });
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box && box.x + box.width).toBeLessThanOrEqual(820 + 1);
    }
    expect(await rowsOf(page)).toBeGreaterThan(1);
  });

  test("mobile (390): buttons stack across multiple rows, all in viewport", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoProducts(page);
    for (const name of BTN_NAMES) {
      const btn = page.getByRole("button", { name });
      await expect(btn).toBeVisible();
      const box = await btn.boundingBox();
      expect(box && box.x).toBeGreaterThanOrEqual(0);
      expect(box && box.x + box.width).toBeLessThanOrEqual(390 + 1);
    }
    expect(await rowsOf(page)).toBeGreaterThanOrEqual(2);
  });
});
