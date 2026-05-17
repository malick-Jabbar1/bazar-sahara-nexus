import { Page, expect, Download } from "@playwright/test";
import { readFile, stat } from "node:fs/promises";

export const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL || "admin@example.com";
export const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD || "Password123!";

/**
 * Admin main navigation routes that should be reachable after sign-in.
 * Keep in sync with src/lib/roleAccess.ts.
 */
export const ADMIN_ROUTES: { path: string; heading: RegExp }[] = [
  { path: "/", heading: /dashboard/i },
  { path: "/suppliers", heading: /suppliers/i },
  { path: "/products", heading: /products/i },
  { path: "/sales", heading: /sales/i },
  { path: "/customers", heading: /customers/i },
  { path: "/returns", heading: /returns/i },
  { path: "/stock-adjustments", heading: /stock adjustments?/i },
  { path: "/purchase-orders", heading: /purchase orders/i },
  { path: "/expenses", heading: /expenses/i },
  { path: "/coupons", heading: /coupons/i },
  { path: "/employees", heading: /employees/i },
  { path: "/inventory-alerts", heading: /inventory alerts/i },
  { path: "/loyalty", heading: /loyalty/i },
  { path: "/locations", heading: /locations/i },
  { path: "/reports", heading: /reports/i },
  { path: "/settings", heading: /settings/i },
  { path: "/admin", heading: /admin/i },
];

/**
 * Sign in as an admin via the /auth page. Reuses the same form the app ships with.
 * Pass `skipIfSignedIn` when running inside a test that may already have a session.
 */
export async function loginAsAdmin(
  page: Page,
  opts: { email?: string; password?: string; skipIfSignedIn?: boolean } = {},
) {
  const email = opts.email ?? ADMIN_EMAIL;
  const password = opts.password ?? ADMIN_PASSWORD;

  await page.goto("/auth");
  // If already signed in, /auth redirects to "/"
  if (opts.skipIfSignedIn && !/\/auth/.test(page.url())) return;

  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();

  // Wait for redirect away from /auth
  await page.waitForURL((url) => !/\/auth$/.test(url.pathname), { timeout: 15_000 });
  await waitForRoleGate(page);
}

/**
 * RoleGate renders a spinner (Loader2 with `animate-spin`) while `useAuth` resolves
 * the user's role. This helper waits until the spinner is gone OR a heading appears.
 */
export async function waitForRoleGate(page: Page) {
  // Spinner uses class "animate-spin" — wait for it to detach.
  await page
    .locator(".animate-spin")
    .first()
    .waitFor({ state: "detached", timeout: 15_000 })
    .catch(() => {/* no spinner present */});
  // Ensure main content is rendered
  await page.locator("main").first().waitFor({ state: "visible", timeout: 10_000 });
}

/**
 * Visit a single gated route, wait for RoleGate, and assert it didn't redirect to "/".
 */
export async function smokeCheckRoute(
  page: Page,
  route: { path: string; heading: RegExp },
) {
  await page.goto(route.path);
  await waitForRoleGate(page);

  // RoleGate would Navigate to "/" on denial. For non-root routes verify the URL stuck.
  if (route.path !== "/") {
    expect(new URL(page.url()).pathname, `route ${route.path} should not redirect`).toBe(
      route.path,
    );
  }

  // Heading h1 is rendered by every page in this app.
  await expect(page.locator("h1").first()).toBeVisible();
}
