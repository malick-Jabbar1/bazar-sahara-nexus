import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  parseArgs,
  sortValidationReport,
  buildAnnotationsSummaryText,
  buildAnnotationObjects,
  validateCycleEvents,
  validateFailureSummary,
  resolveSchemaVersion,
} from "./print-failure-summary.mjs";

/**
 * Coverage for the CI-ergonomics flags:
 *   --schema-version          strict override of a missing/inconsistent version
 *   --sort-paths              deterministic ordering for stable CI diffs
 *   --annotations-json-summary human-readable twin of annotations.json
 */

const SCRIPT = join(process.cwd(), "scripts", "print-failure-summary.mjs");

function run(args) {
  try {
    return { code: 0, out: execFileSync("node", [SCRIPT, ...args], { encoding: "utf8" }) };
  } catch (e) {
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/** Legacy pair: no schemaVersion on the summary, v1 declared on the events. */
function seedLegacyPair(dir, { cycles = [] } = {}) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    join(dir, "failure-summary.json"),
    JSON.stringify({ runCorrelationId: "run-x", specFile: "e2e/a.spec.ts", testTitle: "converges" }),
  );
  writeFileSync(
    join(dir, "cycle-events.json"),
    JSON.stringify({ schemaVersion: 1, runCorrelationId: "run-x", cycles }),
  );
  return dir;
}

describe("--schema-version override", () => {
  it("parses and rejects out-of-range values", () => {
    expect(parseArgs(["--schema-version", "2"]).schemaVersion).toBe(2);
    expect(parseArgs(["--schema-version=1"]).schemaVersion).toBe(1);
    expect(parseArgs([]).schemaVersion).toBeNull();
    expect(() => parseArgs(["--schema-version", "9"])).toThrow(/between 1 and 2/);
    expect(() => parseArgs(["--schema-version", "abc"])).toThrow(/between 1 and 2/);
  });

  it("pins validation to v2 when schemaVersion is missing entirely", () => {
    const doc = { runCorrelationId: "r", specFile: "s", testTitle: "t" };
    // Default behaviour: undeclared → legacy v1 → passes the loose contract.
    expect(validateFailureSummary(doc).valid).toBe(true);
    // Forced: the strict v2 fields are now required and reported by path.
    const forced = validateFailureSummary(doc, "failure-summary.json", { forceVersion: 2 });
    expect(forced.valid).toBe(false);
    expect(forced.version).toBe(2);
    expect(forced.forcedVersion).toBe(2);
    expect(forced.errors.join("\n")).toMatch(/failure-summary\.json\.testId: required string/);
    expect(forced.errors.join("\n")).toMatch(/failure-summary\.json\.schemaVersion: required number/);
    expect(forced.warnings.join("\n")).toMatch(/forced to v2 by --schema-version/);
  });

  it("overrides an inconsistent declared version and says so", () => {
    const res = validateCycleEvents({ schemaVersion: 1, runCorrelationId: "r", cycles: [] }, "cycle-events.json", {
      forceVersion: 2,
    });
    expect(res.version).toBe(2);
    expect(res.declaredVersion).toBe(1);
    expect(res.warnings.join("\n")).toMatch(/declared schemaVersion 1 overridden — validating strictly as v2/);
    expect(res.errors.join("\n")).toMatch(/cycle-events\.json\.testId: required string/);
    // A bogus declared value is still surfaced, not silently swallowed.
    const bogus = resolveSchemaVersion({ schemaVersion: "two" }, "x", { forceVersion: 2 });
    expect(bogus.version).toBe(2);
    expect(bogus.declared).toBe("two");
  });

  it("end-to-end: the same bundle passes by default and fails at forced v2", () => {
    const dir = seedLegacyPair(mkdtempSync(join(tmpdir(), "schemaver-")), { cycles: [] });
    // Migration upgrades the legacy pair, so the default run is clean…
    const relaxed = run(["--validate-many", dir]);
    expect(relaxed.code).toBe(0);
    // …but --schema-version 2 --no-migrate holds it to the real v2 contract.
    const strict = run(["--validate-many", dir, "--schema-version", "2", "--no-migrate"]);
    expect(strict.code).toBe(1);
    expect(strict.out).toMatch(/v2!/); // "!" marks a forced version in the table
    expect(strict.out).toMatch(/failure-summary\.json\.testId: required string/);
    expect(strict.out).toMatch(/! = forced by --schema-version/);
  });
});

describe("--sort-paths determinism", () => {
  const messy = {
    reportVersion: 1,
    files: [
      {
        summary: "b/failure-summary.json",
        file: "b/failure-summary.json",
        kind: "failure-summary",
        status: "fail",
        errors: [
          { path: "z.attempt", message: "expected finite number", missing: false },
          { path: "a.testId", message: "required string", missing: true },
        ],
        missingPaths: ["z.attempt", "a.testId", "a.testId"],
        invalidPaths: ["m.status", "b.project"],
        migrationTrace: [{ path: "z.status", action: "assumed" }, { path: "a.testId", action: "derived" }],
        migrations: ["second", "first", "first"],
        warnings: ["w2", "w1"],
      },
      { summary: "a/failure-summary.json", file: "a/failure-summary.json", kind: "failure-summary", status: "pass", errors: [] },
    ],
  };

  it("sorts files, errors, paths, trace, and dedupes — without mutating the input", () => {
    const before = JSON.stringify(messy);
    const sorted = sortValidationReport(messy);
    expect(JSON.stringify(messy)).toBe(before);
    expect(sorted.sorted).toBe(true);
    expect(sorted.files.map((f) => f.file)).toEqual(["a/failure-summary.json", "b/failure-summary.json"]);
    const f = sorted.files[1];
    expect(f.errors.map((e) => e.path)).toEqual(["a.testId", "z.attempt"]);
    expect(f.missingPaths).toEqual(["a.testId", "z.attempt"]);
    expect(f.invalidPaths).toEqual(["b.project", "m.status"]);
    expect(f.migrationTrace.map((t) => t.path)).toEqual(["a.testId", "z.status"]);
    expect(f.migrations).toEqual(["first", "second"]);
    expect(f.warnings).toEqual(["w1", "w2"]);
  });

  it("is idempotent and order-independent, so CI diffs stay stable", () => {
    const once = sortValidationReport(messy);
    const twice = sortValidationReport(once);
    const reversed = sortValidationReport({ ...messy, files: [...messy.files].reverse() });
    const strip = (r) => JSON.stringify(r.files);
    expect(strip(twice)).toBe(strip(once));
    expect(strip(reversed)).toBe(strip(once));
  });

  it("produces byte-identical reports across two runs with shuffled inputs", () => {
    const root = mkdtempSync(join(tmpdir(), "sortpaths-"));
    const a = seedLegacyPair(join(root, "aaa"), { cycles: "nope" });
    const b = seedLegacyPair(join(root, "bbb"), { cycles: "nope" });
    const readReport = (order) => {
      const out = join(root, `r-${order.join("_").replace(/\W/g, "")}.json`);
      run(["--validate-many", ...order, "--sort-paths", "--report-json", out]);
      const doc = JSON.parse(readFileSync(out, "utf8"));
      delete doc.generatedAt;
      return JSON.stringify(doc);
    };
    expect(readReport([a, b])).toBe(readReport([b, a]));
  });
});

describe("--annotations-json-summary", () => {
  it("renders a markdown report mirroring annotations.json", () => {
    const report = {
      reportVersion: 1,
      files: [
        {
          summary: "s",
          file: "cycle-2-bundle.txt#cycle-events.json",
          bundle: "cycle-2-bundle.txt",
          kind: "cycle-events",
          status: "fail",
          schemaVersion: 2,
          declaredSchemaVersion: 2,
          errors: [
            { path: "cycle-events.json.cycles", message: "expected array, got string", missing: false },
            { path: "cycle-events.json.testTitle", message: "required string, got undefined", missing: true },
          ],
          migrationTrace: [],
        },
        {
          summary: "s2",
          file: "legacy/failure-summary.json",
          kind: "failure-summary",
          status: "pass",
          schemaVersion: 2,
          declaredSchemaVersion: null,
          errors: [],
          migrationTrace: [
            {
              path: "failure-summary.testId",
              action: "derived",
              value: "e2e/a.spec.ts › converges",
              sourceFields: ["specFile", "testTitle"],
              reason: "derived from specFile/testTitle",
            },
          ],
        },
      ],
    };
    const md = buildAnnotationsSummaryText(buildAnnotationObjects(report), { source: "validation-report.json" });
    expect(md).toContain("# E2E artifact validation — annotations");
    expect(md).toContain("- Result: **FAIL**");
    expect(md).toContain("- Errors: 1");
    expect(md).toContain("- Notices (legacy migration): 1");
    expect(md).toContain("Source report: `validation-report.json`");
    // Every failing path of the file is listed, not just the first.
    expect(md).toContain("`cycle-events.json.cycles`");
    expect(md).toContain("`cycle-events.json.testTitle`");
    // Migration notices render as a table row with action + source fields.
    expect(md).toMatch(/\| `failure-summary\.testId` \| derived \|/);
    expect(md).toContain("`specFile`, `testTitle`");
  });

  it("reports a clean run as PASS with no error section", () => {
    const md = buildAnnotationsSummaryText(buildAnnotationObjects({ reportVersion: 1, files: [] }));
    expect(md).toContain("- Result: **PASS**");
    expect(md).toContain("No schema errors.");
    expect(md).not.toContain("## Errors");
  });

  it("writes the markdown file next to annotations.json from the CLI", () => {
    const dir = mkdtempSync(join(tmpdir(), "annmd-"));
    const src = seedLegacyPair(join(dir, "run"), { cycles: "nope" });
    const reportPath = join(dir, "validation-report.json");
    run(["--validate-many", src, "--sort-paths", "--report-json", reportPath]);

    const jsonPath = join(dir, "annotations.json");
    const mdPath = join(dir, "annotations.md");
    const res = run([
      "--annotate-from", reportPath,
      "--github",
      "--annotations-json", jsonPath,
      "--annotations-json-summary", mdPath,
      "--sort-paths",
    ]);
    expect(res.code).toBe(0);

    const md = readFileSync(mdPath, "utf8");
    const doc = JSON.parse(readFileSync(jsonPath, "utf8"));
    expect(md).toContain("- Result: **FAIL**");
    expect(md).toContain(`- Errors: ${doc.errorCount}`);
    expect(md).toContain(`- Notices (legacy migration): ${doc.noticeCount}`);
    // Every error path in the JSON also appears in the markdown twin.
    for (const p of doc.annotations.filter((a) => a.level === "error").flatMap((a) => a.paths)) {
      expect(md).toContain(p);
    }
  });

  it("defaults the summary path from --annotations-json", () => {
    expect(parseArgs(["--annotations-json", "out/ann.json", "--annotations-json-summary"]).annotationsSummary).toBe(
      "out/ann.md",
    );
    expect(parseArgs(["--annotations-json-summary"]).annotationsSummary).toBe("annotations.md");
    expect(parseArgs([]).annotationsSummary).toBeNull();
  });
});
