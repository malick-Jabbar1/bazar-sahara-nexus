import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

/**
 * Integration test for the CI contract:
 *   1. `--report-json`   writes validation-report.json
 *   2. `--annotate-from` turns that report into GitHub annotations
 * The annotations must reference exactly the failing JSON paths recorded
 * in the report — no re-parsing of console text, no drift.
 */

const SCRIPT = join(process.cwd(), "scripts", "print-failure-summary.mjs");

function runScript(args) {
  try {
    return { code: 0, out: execFileSync("node", [SCRIPT, ...args], { encoding: "utf8" }) };
  } catch (e) {
    const err = e;
    return { code: err.status ?? 1, out: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

describe("--report-json → --annotate-from", () => {
  it("emits annotations matching the failing paths in the report", () => {
    const dir = mkdtempSync(join(tmpdir(), "annotate-"));
    // Legacy v1 summary: migratable (testId/status/attempt) but the
    // sibling cycle-events.json is broken beyond repair (`cycles`).
    writeFileSync(
      join(dir, "failure-summary.json"),
      JSON.stringify({
        runCorrelationId: "run-annotate",
        specFile: "e2e/a.spec.ts",
        testTitle: "converges",
      }),
    );
    writeFileSync(
      join(dir, "cycle-events.json"),
      JSON.stringify({ schemaVersion: 2, runCorrelationId: "run-annotate", testId: "i", testTitle: "t", cycles: "nope" }),
    );

    const reportPath = join(dir, "validation-report.json");
    const first = runScript(["--report-json", reportPath, dir]);
    expect(first.code).not.toBe(0);

    const report = JSON.parse(readFileSync(reportPath, "utf8"));
    expect(report.ok).toBe(false);
    const failing = report.files.filter((f) => f.status === "fail");
    expect(failing).toHaveLength(1);
    expect(failing[0].invalidPaths.some((p) => p.endsWith("cycle-events.json.cycles"))).toBe(true);

    const second = runScript(["--annotate-from", reportPath, "--github"]);
    const lines = second.out.split("\n").filter((l) => l.startsWith("::"));
    const errors = lines.filter((l) => l.startsWith("::error"));
    const notices = lines.filter((l) => l.startsWith("::notice"));

    // One ::error per failing file, carrying its first failing path.
    expect(errors).toHaveLength(failing.length);
    for (const f of failing) {
      const path = f.errors[0].path;
      expect(errors.some((l) => l.includes(path))).toBe(true);
    }
    // No annotations for files that passed.
    for (const f of report.files.filter((x) => x.status === "pass")) {
      expect(errors.some((l) => l.includes(`file=${f.file},`))).toBe(false);
    }
    // Migration trace surfaces as notices with the assumed/derived value.
    expect(notices.join("\n")).toMatch(/Legacy field derived/);
    expect(notices.join("\n")).toMatch(/failure-summary\.status/);
    expect(second.code).toBe(0);
  });

  it("--annotations-json writes structured annotations matching the console lines", () => {
    const dir = mkdtempSync(join(tmpdir(), "annotate-json-"));
    writeFileSync(
      join(dir, "failure-summary.json"),
      JSON.stringify({ runCorrelationId: "run-aj", specFile: "e2e/a.spec.ts", testTitle: "converges" }),
    );
    writeFileSync(
      join(dir, "cycle-events.json"),
      JSON.stringify({ schemaVersion: 2, runCorrelationId: "run-aj", testId: "i", testTitle: "t", cycles: "nope" }),
    );

    const reportPath = join(dir, "validation-report.json");
    expect(runScript(["--report-json", reportPath, dir]).code).not.toBe(0);

    const annotationsPath = join(dir, "annotations.json");
    const res = runScript(["--annotate-from", reportPath, "--github", "--annotations-json", annotationsPath]);
    expect(res.code).toBe(0);

    const doc = JSON.parse(readFileSync(annotationsPath, "utf8"));
    expect(doc.annotationsVersion).toBe(1);
    expect(doc.ok).toBe(false);
    expect(doc.errorCount).toBeGreaterThan(0);
    expect(doc.noticeCount).toBeGreaterThan(0);
    expect(doc.errorCount + doc.noticeCount).toBe(doc.annotations.length);

    // One structured entry per emitted workflow command, same order.
    const lines = res.out.split("\n").filter((l) => l.startsWith("::"));
    expect(lines).toHaveLength(doc.annotations.length);
    doc.annotations.forEach((a, i) => {
      expect(lines[i].startsWith(`::${a.level}`)).toBe(true);
      expect(lines[i]).toContain(`file=${a.file}`);
      expect(lines[i]).toContain(a.title);
    });

    // Errors carry the failing JSON paths from the report verbatim.
    const errors = doc.annotations.filter((a) => a.level === "error");
    expect(errors.every((a) => typeof a.path === "string" && a.path.length > 0)).toBe(true);
    expect(errors.some((a) => a.path.endsWith("cycle-events.json.cycles"))).toBe(true);
    expect(errors.some((a) => a.paths.some((p) => p.endsWith("cycle-events.json.cycles")))).toBe(true);

    // Notices describe the v1 → v2 migration with action + source fields.
    const notices = doc.annotations.filter((a) => a.level === "notice");
    expect(notices.every((a) => ["derived", "defaulted", "assumed"].includes(a.action))).toBe(true);
    expect(notices.some((a) => a.path === "failure-summary.status" && a.value === "failed")).toBe(true);
    expect(notices.some((a) => a.sourceFields.includes("specFile"))).toBe(true);
    expect(notices.every((a) => a.toVersion === 2)).toBe(true);
  });

  it("writes an empty, ok annotations document for a clean report", () => {
    const dir = mkdtempSync(join(tmpdir(), "annotate-json-ok-"));
    const reportPath = join(dir, "report.json");
    const annotationsPath = join(dir, "annotations.json");
    writeFileSync(reportPath, JSON.stringify({ reportVersion: 1, ok: true, files: [] }));
    const res = runScript(["--annotate-from", reportPath, "--annotations-json", annotationsPath]);
    expect(res.code).toBe(0);
    const doc = JSON.parse(readFileSync(annotationsPath, "utf8"));
    expect(doc).toMatchObject({ annotationsVersion: 1, ok: true, errorCount: 0, noticeCount: 0, annotations: [] });
  });

  it("exits 0 and emits nothing when the report is clean", () => {
    const dir = mkdtempSync(join(tmpdir(), "annotate-ok-"));
    const reportPath = join(dir, "report.json");
    writeFileSync(reportPath, JSON.stringify({ reportVersion: 1, ok: true, files: [] }));
    const res = runScript(["--annotate-from", reportPath, "--github"]);
    expect(res.code).toBe(0);
    expect(res.out.split("\n").filter((l) => l.startsWith("::"))).toEqual([]);
  });
});
