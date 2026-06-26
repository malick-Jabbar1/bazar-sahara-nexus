import { defineConfig, devices } from "@playwright/test";

/**
 * Run locally:
 *   npm i -D @playwright/test
 *   npx playwright install
 *   E2E_BASE_URL=http://localhost:5173 \
 *   E2E_ADMIN_EMAIL=admin@example.com \
 *   E2E_ADMIN_PASSWORD=secret \
 *     npx playwright test
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 3 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never" }], ["junit", { outputFile: "playwright-report/results.xml" }], ["github"]]
    : [["list"], ["html", { open: "never" }]],
  outputDir: "test-results",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:5173",
    trace: process.env.CI ? "retain-on-failure" : "on-first-retry",
    video: "retain-on-failure",
    screenshot: { mode: "only-on-failure", fullPage: true },
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    acceptDownloads: true,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        ...(process.env.PLAYWRIGHT_VIEWPORT === "mobile"
          ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
          : process.env.PLAYWRIGHT_VIEWPORT === "tablet"
          ? { viewport: { width: 820, height: 1180 }, isMobile: false, hasTouch: true }
          : process.env.PLAYWRIGHT_VIEWPORT === "desktop"
          ? { viewport: { width: 1280, height: 800 } }
          : {}),
      },
    },
  ],
});
