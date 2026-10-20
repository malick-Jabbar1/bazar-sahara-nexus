import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildPayload } from "./upload-convergence.mjs";

function withArtifacts(run) {
  const root = mkdtempSync(join(tmpdir(), "convergence-upload-"));
  const add = (attempt, expected, actual) => {
    const dir = join(root, `attempt-${attempt}`);
    mkdirSync(dir);
    writeFileSync(join(dir, "cycle-events.json"), JSON.stringify({ cycles: [{ cycle: 2, events: [] }] }));
    writeFileSync(join(dir, "failure-summary.json"), JSON.stringify({ attempt, convergence: { cycle: 2, expectedRows: expected, actualRows: actual } }));
  };
  try { run(root, add); } finally { rmSync(root, { recursive: true, force: true }); }
}

describe("convergence CI payload", () => {
  it("preserves measured expected and actual row counts", () => withArtifacts((root, add) => {
    add(0, 52, 51);
    expect(buildPayload(root).cycles[0]).toMatchObject({ cycle: 2, expected: 52, actual: 51, diverged: true });
  }));
  it("selects the latest retry without combining old counts", () => withArtifacts((root, add) => {
    add(0, 52, 51); add(3, 197, 196);
    expect(buildPayload(root).cycles[0]).toMatchObject({ expected: 197, actual: 196 });
  }));
  it("rejects a failed test without convergence evidence", () => withArtifacts(root => {
    expect(() => buildPayload(root, { CONVERGENCE_TEST_OUTCOME: "failure", E2E_CHAOS_CYCLES: "4" })).toThrow(/refusing/);
  }));
  it("reports confirmed success instead of an earlier failed retry", () => withArtifacts((root, add) => {
    add(0, 52, 51);
    expect(buildPayload(root, { CONVERGENCE_TEST_OUTCOME: "success", E2E_CHAOS_CYCLES: "2" }).cycles).toEqual([
      { cycle: 1, diverged: false }, { cycle: 2, diverged: false },
    ]);
  }));
  it("does not fabricate passing cycles without a test outcome", () => withArtifacts(root => {
    expect(() => buildPayload(root, { E2E_CHAOS_CYCLES: "4" })).toThrow(/No measured cycles/);
  }));
});