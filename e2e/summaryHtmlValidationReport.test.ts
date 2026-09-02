import { describe, it, expect } from "vitest";
import {
  buildEmbeddedValidationReport,
  renderSummaryHtml,
  ARTIFACT_SCHEMA_VERSION,
} from "./fixtures/summaryHtml";

/**
 * summary.html embeds the same structured document CI writes with
 * `print-failure-summary.mjs --report-json`, so a reviewer sees both the
 * human migrationTrace explanation and the exact machine-readable result.
 */

const GENERATED_AT = "2026-01-01T00:00:00.000Z";

const goodSummary = {
  schemaVersion: ARTIFACT_SCHEMA_VERSION,
  runCorrelationId: "run-1",
  specFile: "e2e/pos-chaos-reconnect.spec.ts",
  testTitle: "converges after reconnect",
  testId: "t1",
  status: "failed",
  attempt: 0,
};
const goodCycles = {
  schemaVersion: ARTIFACT_SCHEMA_VERSION,
  runCorrelationId: "run-1",
  testId: "t1",
  testTitle: "converges after reconnect",
  cycles: [{ cycle: 2, eventCount: 1, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
};

function render(summary: Record<string, unknown>, cycles: Record<string, unknown>) {
  return renderSummaryHtml({
    title: "converges after reconnect",
    runId: "run-1",
    status: "failed",
    attempt: 0,
    durationMs: 100,
    verbose: false,
    convergence: null,
    jsonSummary: summary,
    cycleJson: cycles,
    cycles: [{ cycle: 2, kinds: { "WS-OPEN": 1 }, events: ["[t] CYCLE=2 WS-OPEN"] }],
    generatedAt: GENERATED_AT,
  });
}

describe("buildEmbeddedValidationReport", () => {
  it("matches the --report-json document shape for a clean run", () => {
    const report = buildEmbeddedValidationReport(goodSummary, goodCycles, GENERATED_AT);
    expect(report).toMatchObject({
      reportVersion: 1,
      generatedAt: GENERATED_AT,
      source: "summary.html",
      schemaVersion: ARTIFACT_SCHEMA_VERSION,
      totalFiles: 2,
      passedFiles: 2,
      failedFiles: 0,
      migratedFiles: 0,
      ok: true,
    });
    expect(report.files.map((f) => f.file)).toEqual(["failure-summary.json", "cycle-events.json"]);
    for (const f of report.files) {
      expect(f.status).toBe("pass");
      expect(f.errors).toEqual([]);
      expect(f.missingPaths).toEqual([]);
      expect(f.invalidPaths).toEqual([]);
    }
  });

  it("splits missing vs invalid paths and carries the migration trace", () => {
    const report = buildEmbeddedValidationReport(
      // v1 legacy: no schemaVersion/testId/status/attempt.
      { runCorrelationId: "run-1", specFile: "e2e/a.spec.ts", testTitle: "converges" },
      { ...goodCycles, cycles: "nope" as unknown as unknown[] },
      GENERATED_AT,
    );
    expect(report.ok).toBe(false);
    expect(report.failedFiles).toBe(2);

    const summaryFile = report.files[0];
    expect(summaryFile.declaredSchemaVersion).toBeNull();
    expect(summaryFile.migrated).toBe(true);
    expect(summaryFile.missingPaths).toContain("failure-summary.json.testId");
    expect(summaryFile.missingPaths).toContain("failure-summary.json.attempt");
    expect(summaryFile.migrationTrace.map((t) => t.path)).toContain("failure-summary.testId");

    const cycleFile = report.files[1];
    expect(cycleFile.invalidPaths).toEqual(["cycle-events.json.cycles"]);
    expect(cycleFile.errors[0].message).toBe("expected array, got string");
  });
});

describe("summary.html embedded report", () => {
  it("inlines the payload and exposes it for download", () => {
    const html = render(goodSummary, goodCycles);
    expect(html).toContain('<h2 id="validation-report">Machine-readable validation result</h2>');
    expect(html).toContain("const EMBEDDED_VALIDATION_REPORT =");
    expect(html).toContain('id="validation-report-download"');
    expect(html).toContain('id="validation-report-copy"');
    // Clean run: no path table, explicit all-clear instead.
    expect(html).toContain("No schema problems");
    // The bundle download carries the report too, so offline triage keeps it.
    expect(html).toContain("sect('validation-report.json (raw JSON)'");

    const embedded = JSON.parse(
      /const EMBEDDED_VALIDATION_REPORT = (\{[\s\S]*?\});\n/.exec(html)![1],
    );
    expect(embedded).toEqual(buildEmbeddedValidationReport(goodSummary, goodCycles, GENERATED_AT));
  });

  it("renders one row per failing path, paired with its migration explanation", () => {
    const html = render(
      { runCorrelationId: "run-1", specFile: "e2e/a.spec.ts", testTitle: "converges" },
      { ...goodCycles, cycles: "nope" },
    );
    expect(html).toContain('<table id="validation-paths">');
    expect(html).toContain("failure-summary.json.testId");
    expect(html).toContain("cycle-events.json.cycles");
    // testId has a v1 → v2 trace; cycles has none and says so.
    expect(html).toContain('data-trace-path="failure-summary.testId"');
    expect(html).toContain("no migration applies");
    // Both banner and machine-readable panel agree on the failing paths.
    const embedded = JSON.parse(
      /const EMBEDDED_VALIDATION_REPORT = (\{[\s\S]*?\});\n/.exec(html)![1],
    );
    for (const f of embedded.files) for (const e of f.errors) expect(html).toContain(e.path);
  });
});
