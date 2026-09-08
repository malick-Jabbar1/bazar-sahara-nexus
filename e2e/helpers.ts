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
 * Optional pre-minted session (no password needed). Set E2E_SESSION_FILE to a
 * JSON file shaped `{ storage_key, session, cookies? }` — the format produced by
 * `lovable auth-session --json`. When present, loginAsAdmin restores that
 * session directly instead of driving the sign-in form. This keeps the suite
 * runnable in environments where the admin password is not available.
 */
export const SESSION_FILE = process.env.E2E_SESSION_FILE || "";

type MintedSession = {
  storage_key: string;
  session: unknown;
  cookies?: Array<Record<string, unknown>>;
};

let mintedSessionCache: MintedSession | null | undefined;

async function readMintedSession(): Promise<MintedSession | null> {
  if (mintedSessionCache !== undefined) return mintedSessionCache;
  if (!SESSION_FILE) return (mintedSessionCache = null);
  try {
    const raw = await readFile(SESSION_FILE, "utf8");
    const parsed = JSON.parse(raw) as MintedSession;
    mintedSessionCache = parsed?.storage_key && parsed?.session ? parsed : null;
  } catch {
    mintedSessionCache = null;
  }
  return mintedSessionCache;
}

/**
 * Sign in as an admin: restores a pre-minted session when E2E_SESSION_FILE is
 * set, otherwise drives the /auth form the app ships with.
 * Pass `skipIfSignedIn` when running inside a test that may already have a session.
 */
export async function loginAsAdmin(
  page: Page,
  opts: { email?: string; password?: string; skipIfSignedIn?: boolean } = {},
) {
  const email = opts.email ?? ADMIN_EMAIL;
  const password = opts.password ?? ADMIN_PASSWORD;

  const minted = await readMintedSession();
  if (minted) {
    const origin = new URL(process.env.E2E_BASE_URL || "http://localhost:8080").origin;
    if (Array.isArray(minted.cookies) && minted.cookies.length) {
      await page
        .context()
        .addCookies(minted.cookies.map((c) => ({ ...c, url: origin })) as never)
        .catch(() => {/* cookie shape mismatch is non-fatal — localStorage carries the session */});
    }
    await page.goto("/");
    await page.evaluate(
      ([key, value]) => window.localStorage.setItem(key as string, value as string),
      [minted.storage_key, JSON.stringify(minted.session)] as const,
    );
    await page.goto("/");
    await waitForRoleGate(page);
    return;
  }

  await page.goto("/auth");
  // If already signed in, /auth redirects to "/"
  if (opts.skipIfSignedIn && !/\/auth/.test(page.url())) return;

  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in|log in/i }).click();

  // Surface the app's own error toast instead of a bare navigation timeout.
  const failed = page.getByText(/invalid login credentials|login failed/i).first();
  const redirected = page.waitForURL((url) => !/\/auth$/.test(url.pathname), { timeout: 15_000 });
  await Promise.race([
    redirected,
    failed.waitFor({ state: "visible", timeout: 15_000 }).then(async () => {
      throw new Error(
        `Sign-in rejected for ${email}: ${(await failed.textContent())?.trim() || "invalid credentials"}. ` +
          `Set E2E_ADMIN_PASSWORD, or point E2E_SESSION_FILE at a pre-minted session.`,
      );
    }),
  ]);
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

/**
 * CI-stable download capture: triggers an action, waits for the download
 * event, saves it to a deterministic path, asserts non-empty, and returns
 * both the path and the raw buffer for content assertions.
 */
export async function captureDownload(
  page: Page,
  trigger: () => Promise<void>,
  opts: { expectMime?: "csv" | "pdf"; timeout?: number } = {},
): Promise<{ path: string; buffer: Buffer; download: Download }> {
  const downloadPromise = page.waitForEvent("download", { timeout: opts.timeout ?? 30_000 });
  await trigger();
  const download = await downloadPromise;
  const path = await download.path();
  if (!path) throw new Error("Download has no on-disk path");
  const info = await stat(path);
  expect(info.size, "download should be non-empty").toBeGreaterThan(0);
  const buffer = await readFile(path);
  if (opts.expectMime === "pdf") {
    expect(buffer.subarray(0, 4).toString()).toBe("%PDF");
  } else if (opts.expectMime === "csv") {
    // CSV must be valid UTF-8 text with at least one delimiter
    const text = buffer.toString("utf8");
    expect(text).toMatch(/[,\n]/);
  }
  return { path, buffer, download };
}

/**
 * Fill a field only when the form actually renders it. The supplier dialog
 * ships without an Address input, so specs must not hard-fail on it.
 */
export async function fillIfPresent(
  scope: { getByLabel: (re: RegExp) => import("@playwright/test").Locator },
  label: RegExp,
  value: string,
) {
  const field = scope.getByLabel(label);
  if (await field.count()) await field.first().fill(value);
}

/**
 * Filters the Suppliers list by text. With a large shared dataset, a newly
 * created supplier may land on a later page, so specs must search before
 * asserting that a row is visible.
 */
export async function searchSuppliers(
  page: import("@playwright/test").Page,
  term: string,
) {
  const box = page.getByPlaceholder(/search suppliers/i);
  await box.fill(term);
  await page.waitForTimeout(400);
}
