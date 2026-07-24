import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  parseArgs,
  computeDeltas,
  buildStructuredRecord,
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
