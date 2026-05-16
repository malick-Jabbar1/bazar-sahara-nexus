import { test, expect } from "@playwright/test";
import { loginAsAdmin, ADMIN_ROUTES, smokeCheckRoute } from "./helpers";

test.describe("Admin main navigation smoke", () => {
  test.beforeEach(async ({ page }) => {
    await loginAsAdmin(page);
  });

  for (const route of ADMIN_ROUTES) {
    test(`route ${route.path} renders for admin`, async ({ page }) => {
      await smokeCheckRoute(page, route);
    });
  }
});
