import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseArgs,
  computeDeltas,
  buildStructuredRecord,
  computeDivergences,
  validateFailureSummary,
  validateCycleEvents,
  selectCycle,
  resolveSchemaVersion,
  buildDivergencesCsv,
  validateArtifactPair,
  migrateDocument,
  extractBundleDocuments,
  isBundlePath,
  buildAnnotationsFromReport,
  buildValidationReport,
  parseErrorPaths,
  CSV_COLUMNS,
  CURRENT_SCHEMA_VERSION,
} from "./print-failure-summary.mjs";

function fixtureSummary(overrides = {}) {
  return {
    runCorrelationId: "run-fixed-abc",
    specFile: "e2e/pos-chaos-reconnect.spec.ts",
    testTitle: "POS chaos › converges after reconnect",
    testId: "t1",
    project: "chromium",
    attempt: 1,
    status: "failed",
    durationMs: 12345,
    verbose: false,
    artifacts: {
      trace: "trace.zip",
      har: "network.har",
      timeline: "timeline.txt",
      console: "console.log",
      websocket: "websocket.log",
      cycleEvents: "cycle-events.json",
      summaryHtml: "summary.html",
      screenshots: ["converge-failure.png", "converge-failure-desktop.png"],
    },
    convergence: {
      message: "cycle 3",
      cycle: 3,
      expectedRows: 12,
      actualRows: 10,
      expectedHeaderTotal: 12,
      actualHeaderTotal: 11,
      timestamp: "2026-07-15T10:11:38.201Z",
    },
    ...overrides,
  };
}

describe("parseArgs", () => {
  it("splits flags from paths", () => {
    const r = parseArgs(["--github", "--json", "a.json", "b.json"]);
    expect(r.useGithub).toBe(true);
    expect(r.jsonMode).toBe(true);
    expect(r.failOnAny).toBe(false);
    expect(r.paths).toEqual(["a.json", "b.json"]);
  });

  it("defaults to non-github non-json", () => {
    const r = parseArgs([]);
    // useGithub can be true if GITHUB_ACTIONS=true in env — accept both
    expect(typeof r.useGithub).toBe("boolean");
    expect(r.jsonMode).toBe(false);
    expect(r.paths).toEqual([]);
  });
});

describe("computeDeltas", () => {
  it("returns null when no convergence block", () => {
    expect(computeDeltas(null)).toBeNull();
  });

  it("picks supplierRows when it diverged more", () => {
    const d = computeDeltas({
      expectedRows: 10, actualRows: 5,
      expectedHeaderTotal: 10, actualHeaderTotal: 9,
    });
    expect(d.rowsDelta).toBe(-5);
    expect(d.headerDelta).toBe(-1);
    expect(d.worstMetric).toBe("supplierRows");
    expect(d.worstDelta).toBe(-5);
  });

  it("picks headerTotal when it diverged more", () => {
    const d = computeDeltas({
      expectedRows: 10, actualRows: 10,
      expectedHeaderTotal: 10, actualHeaderTotal: 3,
    });
    expect(d.worstMetric).toBe("headerTotal");
    expect(d.worstDelta).toBe(-7);
  });

  it("reports 'none' when both match", () => {
    const d = computeDeltas({
      expectedRows: 4, actualRows: 4,
      expectedHeaderTotal: 4, actualHeaderTotal: 4,
    });
    expect(d.worstMetric).toBe("none");
    expect(d.worstDelta).toBe(0);
  });
});

describe("buildStructuredRecord", () => {
  const tmp = mkdtempSync(join(tmpdir(), "pfs-"));
  const nested = join(tmp, "test-results", "pos-chaos-attempt1");
  mkdirSync(nested, { recursive: true });
  const summaryPath = join(nested, "failure-summary.json");
  writeFileSync(summaryPath, JSON.stringify(fixtureSummary()));

  it("produces a stable record shape with resolved artifact paths", () => {
    const rec = buildStructuredRecord(fixtureSummary(), summaryPath);
    expect(rec.runCorrelationId).toBe("run-fixed-abc");
    expect(rec.specFile).toBe("e2e/pos-chaos-reconnect.spec.ts");
    expect(rec.failingCycle).toBe(3);
    expect(rec.deltas.worstMetric).toBe("supplierRows");
    expect(rec.deltas.rowsDelta).toBe(-2);
    // Artifact paths are always joined next to the summary file.
    expect(rec.artifacts.trace).toMatch(/pos-chaos-attempt1[\\/]+trace\.zip$/);
    expect(rec.artifacts.har).toMatch(/network\.har$/);
    expect(rec.artifacts.screenshots).toHaveLength(2);
    expect(rec.artifacts.screenshots[0]).toMatch(/converge-failure\.png$/);
  });

  it("handles missing convergence + missing artifacts", () => {
    const rec = buildStructuredRecord(
      fixtureSummary({ convergence: null, artifacts: {} }),
      summaryPath,
    );
    expect(rec.convergence).toBeNull();
    expect(rec.deltas).toBeNull();
    expect(rec.failingCycle).toBeNull();
    expect(rec.artifacts.trace).toBeNull();
    expect(rec.artifacts.screenshots).toEqual([]);
  });
});

describe("parseArgs --cycle / --bundle-dir", () => {
  it("parses --cycle as a number and keeps it out of paths", () => {
    const r = parseArgs(["--cycle", "3", "a.json"]);
    expect(r.cycle).toBe(3);
    expect(r.paths).toEqual(["a.json"]);
  });

  it("supports --cycle=N and --bundle-dir=DIR inline form", () => {
    const r = parseArgs(["--cycle=7", "--bundle-dir=out/bundles"]);
    expect(r.cycle).toBe(7);
    expect(r.bundleDir).toBe("out/bundles");
    expect(r.paths).toEqual([]);
  });

  it("throws on a non-numeric cycle", () => {
    expect(() => parseArgs(["--cycle", "abc"])).toThrow(/--cycle expects a number/);
  });

  it("defaults cycle and bundleDir to null", () => {
    const r = parseArgs([]);
    expect(r.cycle).toBeNull();
    expect(r.bundleDir).toBeNull();
  });
});

describe("validateFailureSummary", () => {
  it("accepts the fixture", () => {
    expect(validateFailureSummary(fixtureSummary()).valid).toBe(true);
  });

  it("rejects a non-object root", () => {
    const r = validateFailureSummary(null);
    expect(r.valid).toBe(false);
    expect(r.errors[0]).toMatch(/expected a JSON object/);
  });

  it("reports missing required fields", () => {
    const s = fixtureSummary();
    delete s.runCorrelationId;
    delete s.specFile;
    const r = validateFailureSummary(s);
    expect(r.valid).toBe(false);
    expect(r.errors.join("\n")).toMatch(/runCorrelationId/);
    expect(r.errors.join("\n")).toMatch(/specFile/);
  });

  it("reports malformed convergence metrics", () => {
    const r = validateFailureSummary(
      fixtureSummary({ convergence: { expectedRows: "12", actualRows: 10, expectedHeaderTotal: 12 } }),
    );
    expect(r.valid).toBe(false);
    expect(r.errors.join("\n")).toMatch(/expectedRows: expected finite number, got string/);
    expect(r.errors.join("\n")).toMatch(/actualHeaderTotal: required number/);
  });

  it("reports malformed artifacts", () => {
    const r = validateFailureSummary(fixtureSummary({ artifacts: { trace: 5, screenshots: [1] } }));
    expect(r.valid).toBe(false);
    expect(r.errors.join("\n")).toMatch(/artifacts.trace: expected string/);
    expect(r.errors.join("\n")).toMatch(/screenshots\[0\]/);
  });
});

describe("validateCycleEvents", () => {
  const doc = {
    runCorrelationId: "run-fixed-abc",
    testId: "t1",
    convergenceCycle: 3,
    cycles: [{ cycle: 3, eventCount: 2, kinds: { "WS-OPEN": 1 }, events: ["a", "b"] }],
  };

  it("accepts a well-formed document", () => {
    expect(validateCycleEvents(doc).valid).toBe(true);
  });

  it("rejects a missing cycles array", () => {
    const r = validateCycleEvents({ runCorrelationId: "x" });
    expect(r.valid).toBe(false);
    expect(r.errors.join()).toMatch(/cycles: expected array/);
  });

  it("rejects a cycle entry without a numeric cycle", () => {
    const r = validateCycleEvents({ runCorrelationId: "x", cycles: [{ eventCount: 1 }] });
    expect(r.valid).toBe(false);
    expect(r.errors.join()).toMatch(/cycles\[0\].cycle: required number/);
  });

  it("selectCycle returns the matching cycle or null", () => {
    expect(selectCycle(doc, 3).eventCount).toBe(2);
    expect(selectCycle(doc, 99)).toBeNull();
  });

  it("selectCycle throws on a malformed doc", () => {
    expect(() => selectCycle({ cycles: "nope" }, 1)).toThrow(/Invalid cycle-events\.json/);
  });
});

describe("computeDivergences", () => {
  it("returns a stable ordered metric list", () => {
    const d = computeDivergences({
      expectedRows: 12, actualRows: 10,
      expectedHeaderTotal: 12, actualHeaderTotal: 12,
    });
    expect(d.map((m) => m.key)).toEqual(["supplierRows", "headerTotal"]);
    expect(d[0]).toMatchObject({ expected: 12, actual: 10, delta: -2, diverged: true });
    expect(d[1]).toMatchObject({ delta: 0, diverged: false });
  });

  it("returns an empty list without convergence data", () => {
    expect(computeDivergences(null)).toEqual([]);
  });
});

describe("buildStructuredRecord validation + cycle override", () => {
  it("throws a schema error for a malformed summary", () => {
    expect(() => buildStructuredRecord({ foo: 1 }, "/tmp/failure-summary.json")).toThrow(
      /Invalid failure-summary\.json/,
    );
  });

  it("uses the auto-detected cycle by default", () => {
    const rec = buildStructuredRecord(fixtureSummary(), "/tmp/failure-summary.json");
    expect(rec.failingCycle).toBe(3);
    expect(rec.cycleSource).toBe("auto");
    expect(rec.topMetric).toBe("supplierRows");
    expect(rec.divergences).toHaveLength(2);
  });

  it("honours an explicit --cycle override", () => {
    const rec = buildStructuredRecord(fixtureSummary(), "/tmp/failure-summary.json", { cycle: 9 });
    expect(rec.failingCycle).toBe(9);
    expect(rec.requestedCycle).toBe(9);
    expect(rec.cycleSource).toBe("cli");
  });
});


describe("schemaVersion handling", () => {
  it("treats a missing schemaVersion as legacy v1 with a warning", () => {
    const res = validateFailureSummary(fixtureSummary());
    expect(res.valid).toBe(true);
    expect(res.version).toBe(1);
    expect(res.warnings.join(" ")).toMatch(/legacy v1/);
  });

  it("enforces the stricter v2 requirements when declared", () => {
    const res = validateFailureSummary({
      schemaVersion: 2,
      runCorrelationId: "r",
      specFile: "a.spec.ts",
      testTitle: "t",
    });
    expect(res.valid).toBe(false);
    expect(res.errors.join("\n")).toMatch(/testId: required string/);
    expect(res.errors.join("\n")).toMatch(/attempt: required number/);
  });

  it("accepts a complete v2 document", () => {
    const res = validateFailureSummary({
      ...fixtureSummary(),
      schemaVersion: 2,
      testId: "t1",
      status: "failed",
      attempt: 1,
    });
    expect(res.errors).toEqual([]);
    expect(res.version).toBe(2);
  });

  it("clamps future versions to the current one and warns", () => {
    const r = resolveSchemaVersion({ schemaVersion: 99 }, "failure-summary.json");
    expect(r.version).toBe(CURRENT_SCHEMA_VERSION);
    expect(r.warnings.join(" ")).toMatch(/newer than this printer supports/);
  });

  it("flags a non-integer schemaVersion", () => {
    const res = validateCycleEvents({ schemaVersion: "2", runCorrelationId: "r", cycles: [] });
    expect(res.valid).toBe(false);
    expect(res.errors.join("\n")).toMatch(/schemaVersion: expected positive integer/);
  });

  it("still validates legacy cycle-events documents", () => {
    const res = validateCycleEvents({ runCorrelationId: "r", cycles: [{ cycle: 1, eventCount: 0 }] });
    expect(res.valid).toBe(true);
    expect(res.version).toBe(1);
  });
});

describe("--csv divergences export", () => {
  it("emits a stable header and one row per metric", () => {
    const rec = buildStructuredRecord(fixtureSummary(), "/tmp/failure-summary.json");
    const csv = buildDivergencesCsv([rec]);
    const lines = csv.trim().split("\n");
    expect(lines[0]).toBe(CSV_COLUMNS.join(","));
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain("supplierRows");
    expect(lines[2]).toContain("headerTotal");
  });

  it("quotes cells containing commas or quotes", () => {
    const rec = buildStructuredRecord(
      fixtureSummary({ testTitle: 'chaos, "reconnect"' }),
      "/tmp/failure-summary.json",
    );
    const csv = buildDivergencesCsv([rec]);
    expect(csv).toContain('"chaos, ""reconnect"""');
  });

  it("produces only a header when there are no records", () => {
    expect(buildDivergencesCsv([]).trim()).toBe(CSV_COLUMNS.join(","));
  });
});

describe("--validate-only / validateArtifactPair", () => {
  function writePair(summary, cycles) {
    const dir = mkdtempSync(join(tmpdir(), "validate-"));
    writeFileSync(join(dir, "failure-summary.json"), JSON.stringify(summary));
    if (cycles !== undefined) writeFileSync(join(dir, "cycle-events.json"), JSON.stringify(cycles));
    return dir;
  }

  it("reports both files as valid", async () => {
    const dir = writePair(
      { ...fixtureSummary(), schemaVersion: 2, testId: "t1", status: "failed", attempt: 0 },
      { schemaVersion: 2, runCorrelationId: "r", testId: "t1", testTitle: "t", cycles: [] },
    );
    const res = await validateArtifactPair(join(dir, "failure-summary.json"));
    expect(res).toHaveLength(2);
    expect(res.every((r) => r.valid)).toBe(true);
  });

  it("reports malformed JSON with a readable error", async () => {
    const dir = mkdtempSync(join(tmpdir(), "validate-"));
    writeFileSync(join(dir, "failure-summary.json"), "{ not json");
    const [res] = await validateArtifactPair(join(dir, "failure-summary.json"));
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toMatch(/not valid JSON/);
  });

  it("does not require a sibling cycle-events.json", async () => {
    const dir = writePair(fixtureSummary());
    const res = await validateArtifactPair(join(dir, "failure-summary.json"));
    expect(res).toHaveLength(1);
    expect(res[0].valid).toBe(true);
  });

  it("surfaces missing v2 fields in cycle-events.json", async () => {
    const dir = writePair(fixtureSummary(), { schemaVersion: 2, runCorrelationId: "r", cycles: [] });
    const res = await validateArtifactPair(join(dir, "failure-summary.json"));
    const ce = res.find((r) => r.file.endsWith("cycle-events.json"));
    expect(ce.valid).toBe(false);
    expect(ce.errors.join("\n")).toMatch(/testTitle: required string/);
  });
});

describe("parseArgs new flags", () => {
  it("parses --validate-only and bare --csv", () => {
    const a = parseArgs(["--validate-only", "--csv"]);
    expect(a.validateOnly).toBe(true);
    expect(a.csv).toBe("-");
  });

  it("parses --csv=<path> and --csv <path>", () => {
    expect(parseArgs(["--csv=out.csv"]).csv).toBe("out.csv");
    expect(parseArgs(["--csv", "out.csv"]).csv).toBe("out.csv");
    expect(parseArgs(["--csv", "out.csv"]).paths).toEqual([]);
  });

  it("defaults both flags off", () => {
    const a = parseArgs([]);
    expect(a.validateOnly).toBe(false);
    expect(a.csv).toBeNull();
  });
});

describe("legacy migration + validation report", () => {
  it("migrates a v1 failure-summary to v2 and reports assumptions", () => {
    const { doc, migrations, migrated } = migrateDocument(
      { runCorrelationId: "run-1", specFile: "e2e/a.spec.ts", testTitle: "converges" },
      "failure-summary",
    );
    expect(migrated).toBe(true);
    expect(doc.schemaVersion).toBe(2);
    expect(doc.testId).toBe("e2e/a.spec.ts › converges");
    expect(doc.status).toBe("failed");
    expect(doc.attempt).toBe(0);
    expect(migrations.join("\n")).toMatch(/assumed to "failed"/);
    expect(validateFailureSummary(doc).valid).toBe(true);
  });

  it("leaves a current v2 document untouched", () => {
    const input = { schemaVersion: 2, testId: "x", status: "failed", attempt: 1 };
    const { doc, migrated } = migrateDocument(input, "failure-summary");
    expect(migrated).toBe(false);
    expect(doc).toBe(input);
  });

  it("still fails when required fields cannot be derived", () => {
    const { doc } = migrateDocument({}, "cycle-events");
    expect(validateCycleEvents(doc).valid).toBe(false);
  });

  it("builds a per-file pass/fail report with missing/invalid paths", () => {
    const report = buildValidationReport([
      {
        summary: "a/failure-summary.json",
        results: [
          { file: "a/failure-summary.json", kind: "failure-summary", valid: true, version: 2, declaredVersion: 2, migrations: [], errors: [], warnings: [] },
          {
            file: "a/cycle-events.json",
            kind: "cycle-events",
            valid: false,
            version: 2,
            declaredVersion: null,
            migrated: true,
            migrations: ["cycle-events.schemaVersion: undeclared (legacy v1) → v2"],
            errors: ["a/cycle-events.json.cycles: expected array, got undefined", "a/cycle-events.json.testId: required string, got undefined"],
            warnings: [],
          },
        ],
      },
    ]);
    expect(report.totalFiles).toBe(2);
    expect(report.passedFiles).toBe(1);
    expect(report.failedFiles).toBe(1);
    expect(report.migratedFiles).toBe(1);
    expect(report.ok).toBe(false);
    const bad = report.files[1];
    expect(bad.missingPaths).toEqual(["a/cycle-events.json.testId"]);
    expect(bad.invalidPaths).toEqual(["a/cycle-events.json.cycles"]);
    expect(bad.failingSchemaVersion).toBe(null);
  });
});

describe("migration trace, cycle bundles, and report-driven annotations", () => {
  it("records a structured per-path migration trace with source fields", () => {
    const { trace } = migrateDocument(
      { runCorrelationId: "run-1", specFile: "e2e/a.spec.ts", testTitle: "converges" },
      "failure-summary",
    );
    const byPath = Object.fromEntries(trace.map((t) => [t.path, t]));
    expect(byPath["failure-summary.testId"]).toMatchObject({
      action: "derived",
      sourceFields: ["specFile", "testTitle"],
      value: "e2e/a.spec.ts › converges",
    });
    expect(byPath["failure-summary.status"].action).toBe("assumed");
    expect(byPath["failure-summary.attempt"].action).toBe("defaulted");
    expect(byPath["failure-summary.schemaVersion"]).toMatchObject({
      action: "upgraded",
      fromVersion: null,
      toVersion: 2,
    });
  });

  it("parses bundle sections and extracts both embedded JSON documents", () => {
    const bundle = [
      "Cycle bundle for cycle=2",
      "===== CONSOLE (1) =====",
      "CYCLE=2 hello",
      "===== failure-summary.json (raw JSON) =====",
      JSON.stringify({ schemaVersion: 2, runCorrelationId: "r", specFile: "a", testTitle: "t", testId: "i", status: "failed", attempt: 0 }),
      "===== cycle-events.json (raw JSON) =====",
      JSON.stringify({ schemaVersion: 2, runCorrelationId: "r", testId: "i", testTitle: "t", cycles: [] }),
    ].join("\n");
    const { docs, errors } = extractBundleDocuments(bundle);
    expect(errors).toEqual([]);
    expect(docs["failure-summary"].testId).toBe("i");
    expect(docs["cycle-events"].cycles).toEqual([]);
  });

  it("flags a bundle that is missing one of the JSON documents", () => {
    const { docs, errors } = extractBundleDocuments("===== CONSOLE (0) =====\n");
    expect(docs["failure-summary"]).toBeUndefined();
    expect(errors).toEqual([]);
  });

  it("recognises downloaded bundle filenames", () => {
    expect(isBundlePath("cycle-3-bundle.txt")).toBe(true);
    expect(isBundlePath("/tmp/x/cycle-__all__-bundle.txt")).toBe(true);
    expect(isBundlePath("failure-summary.json")).toBe(false);
  });

  it("builds annotations from a validation report without re-parsing text", () => {
    const report = buildValidationReport([
      {
        summary: "cycle-2-bundle.txt",
        results: [
          {
            file: "cycle-2-bundle.txt#failure-summary.json",
            bundle: "cycle-2-bundle.txt",
            kind: "failure-summary",
            valid: false,
            errors: ["failure-summary.json.testId: required string, got undefined"],
            warnings: [],
            migrations: [],
            migrationTrace: [
              { path: "failure-summary.status", field: "status", action: "assumed", value: "failed", sourceFields: [], reason: "legacy" },
            ],
          },
        ],
      },
    ]);
    expect(report.files[0].source).toBe("cycle-bundle");
    expect(report.files[0].migrationTrace[0].action).toBe("assumed");
    const lines = buildAnnotationsFromReport(report);
    expect(lines[0]).toContain("::error file=cycle-2-bundle.txt");
    expect(lines[0]).toContain("failure-summary.json.testId");
    expect(lines[1]).toContain("::notice");
    expect(lines[1]).toContain("Legacy field assumed");
  });
});
