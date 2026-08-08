import { test, expect } from "@playwright/test";
import { loginAsAdmin, ADMIN_EMAIL } from "./helpers";

/**
 * The Admin Panel sidebar entry is auto-hidden for everyone except the
 * owner account (see `isAdminPanelUser` in src/lib/roleAccess.ts).
 *
 * Owner credentials are opt-in via env so CI does not hardcode them:
 *   E2E_OWNER_EMAIL=ajmallack@gmail.com E2E_OWNER_PASSWORD=... bunx playwright test admin-link-visibility
 */
const OWNER_EMAIL = process.env.E2E_OWNER_EMAIL || "ajmallack@gmail.com";
const OWNER_PASSWORD = process.env.E2E_OWNER_PASSWORD || "";

const adminLink = (page: import("@playwright/test").Page) =>
  page.getByRole("link", { name: /admin panel/i });

test.describe("Admin Panel link visibility", () => {
  test("is hidden by default for a non-owner account", async ({ page }) => {
    test.skip(
      ADMIN_EMAIL.toLowerCase() === OWNER_EMAIL.toLowerCase(),
      "E2E_ADMIN_EMAIL is the owner account — nothing to assert as non-owner",
    );
    await loginAsAdmin(page);
    await expect(adminLink(page)).toHaveCount(0);
  });

  test("direct /admin navigation does not surface the link for a non-owner", async ({ page }) => {
    test.skip(
      ADMIN_EMAIL.toLowerCase() === OWNER_EMAIL.toLowerCase(),
      "E2E_ADMIN_EMAIL is the owner account",
    );
    await loginAsAdmin(page);
    await page.goto("/admin");
    await expect(adminLink(page)).toHaveCount(0);
  });

  test("appears only for the owner account", async ({ page }) => {
    test.skip(!OWNER_PASSWORD, "Set E2E_OWNER_PASSWORD to run the owner-visibility check");
    await loginAsAdmin(page, { email: OWNER_EMAIL, password: OWNER_PASSWORD });
    const link = adminLink(page);
    await expect(link).toBeVisible();
    await link.click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.locator("h1").first()).toBeVisible();
  });
});
