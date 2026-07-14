import { test, expect } from "./fixtures/captureArtifacts";
import { loginAsAdmin, waitForRoleGate } from "./helpers";

/**
 * Meta-test: verifies that when E2E_VERBOSE_LOGS=1 is set, the
 * captureArtifacts fixture actually records REST request/response payloads
 * into the shared `timelineLog` (which is what gets written to
 * `timeline.txt` on failure).
 *
 * The fixture only records REST lines when the env var is truthy, so we
 * run the assertion only in that mode. Without the flag the spec is
 * skipped so normal CI runs stay quiet — matching the "quiet by default,
 * deep debug on demand" behaviour documented in the README.
 *
 * If a future refactor accidentally drops REST logging under verbose
 * mode, the debug artifact bundle would silently lose payload evidence
 * on convergence failures; this spec catches that regression cheaply.
 */

const VERBOSE = process.env.E2E_VERBOSE_LOGS === "1" || process.env.E2E_VERBOSE_LOGS === "true";

test.describe("captureArtifacts — verbose REST/WS logging", () => {
  test.skip(!VERBOSE, "E2E_VERBOSE_LOGS not enabled; skipping verbose payload assertion");

  test("timeline records REST-REQ / REST-RES lines when verbose is on", async ({
    page,
    timelineLog,
  }) => {
    await loginAsAdmin(page);
    await page.goto("/suppliers");
    await waitForRoleGate(page);

    // Wait for at least one REST request/response pair to land in the timeline.
    await expect
      .poll(() => timelineLog.filter((l) => l.includes("REST-REQ")).length, {
        timeout: 15_000,
        message: "expected verbose REST-REQ lines in the merged timeline",
      })
      .toBeGreaterThan(0);

    const hasResponse = timelineLog.some((l) => l.includes("REST-RES"));
    expect(hasResponse, "expected verbose REST-RES lines in the merged timeline").toBe(true);
  });
});
