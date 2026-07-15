import { randomBytes } from "node:crypto";

/**
 * Shared per-run context accessible to every spec + fixture.
 *
 * `RUN_CORRELATION_ID` stays stable across a whole `playwright test`
 * invocation (and across per-test retries within it) so artifact
 * filenames from an original failure and its retries share the same
 * prefix. Callers can override by setting `E2E_RUN_CORRELATION_ID`
 * (CI does this so the same ID appears in the workflow run name AND
 * the uploaded artifacts).
 */
export const RUN_CORRELATION_ID: string =
  process.env.E2E_RUN_CORRELATION_ID?.trim() ||
  `run-${new Date().toISOString().replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}`;

// ---------------------------------------------------------------------------
// Current chaos/convergence cycle tracker. Specs call `setCurrentCycle(n)` at
// the top of each cycle; the captureArtifacts fixture reads it to tag every
// console / websocket / REST log line with `CYCLE=<n>` so a reviewer can
// jump to the exact failing cycle.
// ---------------------------------------------------------------------------
let currentCycle: number | null = null;

export function setCurrentCycle(n: number | null): void {
  currentCycle = n;
}

export function getCurrentCycle(): number | null {
  return currentCycle;
}

export function cycleTag(): string {
  return currentCycle == null ? "" : ` CYCLE=${currentCycle}`;
}

// ---------------------------------------------------------------------------
// Screenshot viewports for convergence failures. Controlled via
// `E2E_SCREENSHOT_VIEWPORTS` (comma-separated list of `mobile|tablet|desktop`).
// Default: all three. `none` or an empty list disables extra screenshots.
// ---------------------------------------------------------------------------
export interface ScreenshotViewport {
  name: "mobile" | "tablet" | "desktop";
  width: number;
  height: number;
}

const VIEWPORT_PRESETS: Record<ScreenshotViewport["name"], ScreenshotViewport> = {
  mobile: { name: "mobile", width: 390, height: 844 },
  tablet: { name: "tablet", width: 820, height: 1180 },
  desktop: { name: "desktop", width: 1280, height: 800 },
};

export function parseScreenshotViewports(
  raw: string | undefined = process.env.E2E_SCREENSHOT_VIEWPORTS,
): ScreenshotViewport[] {
  if (raw === undefined) {
    return [VIEWPORT_PRESETS.desktop, VIEWPORT_PRESETS.tablet, VIEWPORT_PRESETS.mobile];
  }
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === "none" || trimmed === "off") return [];
  return trimmed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name) => VIEWPORT_PRESETS[name as ScreenshotViewport["name"]])
    .filter((v): v is ScreenshotViewport => Boolean(v));
}

// ---------------------------------------------------------------------------
// Convergence metrics captured at the moment a supplier convergence assertion
// fails, so the fixture can emit them into `failure-summary.json`.
// Keyed by `testInfo.testId` because parallel workers may race.
// ---------------------------------------------------------------------------
export interface ConvergenceMetrics {
  expectedRows: number;
  expectedHeaderTotal: number;
  actualRows: number;
  actualHeaderTotal: number;
  cycle: number | null;
  message: string;
  timestamp: string;
}

const convergenceStore = new Map<string, ConvergenceMetrics>();

export function recordConvergenceFailure(testId: string, m: ConvergenceMetrics): void {
  convergenceStore.set(testId, m);
}

export function readConvergenceFailure(testId: string): ConvergenceMetrics | undefined {
  return convergenceStore.get(testId);
}
