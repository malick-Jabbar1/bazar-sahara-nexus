import { describe, it, expect } from "vitest";
import {
  renderSummaryHtml,
  collectSchemaProblems,
  buildArtifactMigrationTrace,
} from "./fixtures/captureArtifacts";

/**
 * Snapshot guard for the triage dashboard's schema banner and
 * migrationTrace rendering.
 *
 * These two blocks are the contract between `summary.html` and
 * `scripts/print-failure-summary.mjs`: the banner prints the *exact*
 * JSON paths the CLI reports, and the trace explains the v1 → v2
 * migration with the same action/source-field vocabulary. Snapshotting
 * only these fragments (not the whole page) keeps the test stable
 * against cosmetic layout changes while still failing loudly if a path
 * string, an action label, or a source field drifts.
 */

const BASE_SUMMARY = {
  schemaVersion: 2,
  runCorrelationId: "run-snap",
  specFile: "e2e/pos-chaos-reconnect.spec.ts",
  testTitle: "POS chaos › converges after reconnect",
  testId: "snap-t1",
  project: "chromium",
  attempt: 0,
  status: "failed",
  durationMs: 1234,
  verbose: false,
  artifacts: { cycleEvents: "cycle-events.json", summaryHtml: "summary.html", screenshots: [] },
  convergence: null,
};

const BASE_CYCLES = {
  schemaVersion: 2,
  runCorrelationId: "run-snap",
  testId: "snap-t1",
  testTitle: "POS chaos › converges after reconnect",
  convergenceCycle: 2,
  cycles: [{ cycle: 2, eventCount: 1, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
};

function render(jsonSummary: Record<string, unknown>, cycleJson: Record<string, unknown>) {
  return renderSummaryHtml({
    title: "POS chaos › converges after reconnect",
    runId: "run-snap",
    status: "failed",
    attempt: 0,
    durationMs: 1234,
    verbose: false,
    convergence: null,
    jsonSummary,
    cycleJson,
    cycles: [{ cycle: 2, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
  });
}

/** Pull one HTML block out of the page so snapshots ignore the rest. */
function section(html: string, startMarker: string, endMarker: string): string {
  const start = html.indexOf(startMarker);
  if (start === -1) return "";
  const end = html.indexOf(endMarker, start);
  return html
    .slice(start, end === -1 ? undefined : end)
    .replace(/\n\s+/g, "\n")
    .trim();
}

const banner = (html: string) => section(html, '<div class="schema-banner"', "</div>");
const migration = (html: string) => section(html, '<h2 id="migration-trace">', "</ul>");

describe("summary.html — schema banner + migrationTrace rendering", () => {
  it("renders no banner and no migration section for a healthy v2 pair", () => {
    const html = render({ ...BASE_SUMMARY }, { ...BASE_CYCLES });
    expect(banner(html)).toBe("");
    expect(migration(html)).toBe("");
    expect(collectSchemaProblems({ ...BASE_SUMMARY }, { ...BASE_CYCLES })).toEqual([]);
  });

  it("keeps the exact invalid JSON paths stable at schemaVersion 2", () => {
    const problems = collectSchemaProblems(
      { ...BASE_SUMMARY, testId: undefined, attempt: "one" } as Record<string, unknown>,
      { ...BASE_CYCLES, testTitle: undefined, cycles: "nope" } as Record<string, unknown>,
    );
    // Exact strings — these are what --validate-many prints and what CI
    // annotations point at. Changing them is a breaking contract change.
    expect(problems.map((p) => p.path)).toMatchInlineSnapshot(`
      [
        "failure-summary.json.testId",
        "failure-summary.json.attempt",
        "cycle-events.json.testTitle",
        "cycle-events.json.cycles",
      ]
    `);
    expect(problems.map((p) => `${p.path}: ${p.problem}`)).toMatchSnapshot();
  });

  it("renders the banner with clickable artifact links per invalid path", () => {
    const html = render(
      { ...BASE_SUMMARY, testId: undefined } as Record<string, unknown>,
      { ...BASE_CYCLES, cycles: "nope" } as Record<string, unknown>,
    );
    const b = banner(html);
    expect(b).toContain("Schema validation failed");
    expect(b).toContain('href="./failure-summary.json"');
    expect(b).toContain('href="./cycle-events.json"');
    expect(b).toContain("<code>failure-summary.json.testId</code>");
    expect(b).toContain("<code>cycle-events.json.cycles</code>");
    expect(b).toMatchSnapshot();
  });

  it("computes a stable v1 → v2 migration trace for legacy documents", () => {
    const trace = buildArtifactMigrationTrace("failure-summary", {
      runCorrelationId: "run-legacy",
      specFile: "e2e/a.spec.ts",
      testTitle: "converges",
    });
    expect(
      trace.map((t) => ({
        path: t.path,
        action: t.action,
        value: t.value,
        sourceFields: t.sourceFields,
        fromVersion: t.fromVersion,
        toVersion: t.toVersion,
      })),
    ).toMatchSnapshot();
    // v2 documents are already current — nothing may be inferred.
    expect(buildArtifactMigrationTrace("failure-summary", { ...BASE_SUMMARY })).toEqual([]);
    expect(buildArtifactMigrationTrace("cycle-events", { ...BASE_CYCLES })).toEqual([]);
  });

  it("renders the legacy migration section and per-path trace lines", () => {
    const legacySummary = {
      runCorrelationId: "run-legacy",
      specFile: "e2e/a.spec.ts",
      testTitle: "converges",
    } as Record<string, unknown>;
    const html = render(legacySummary, { ...BASE_CYCLES });
    const m = migration(html);
    expect(m).toContain("Legacy migration (v1 → v2)");
    expect(m).toMatchSnapshot();
    // Every inferred field also annotates its banner entry.
    const b = banner(html);
    expect(b).toContain("v1 → v2 migration:");
    expect(b).toMatch(/trace-(derived|defaulted|assumed)/);
  });
});
