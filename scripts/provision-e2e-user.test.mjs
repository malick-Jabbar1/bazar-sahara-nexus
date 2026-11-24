import { describe, it, expect } from "vitest";
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

function provision(response, check) {
  const root = mkdtempSync(join(tmpdir(), "provision-check-"));
  const output = join(root, "github-env");
  // Replace only curl: no remote account or real credentials are used.
  writeFileSync(join(root, "response.json"), JSON.stringify(response));
  writeFileSync(join(root, "curl"), '#!/bin/sh\ncat "$PROVISION_FIXTURE"\n', { mode: 0o755 });
  try {
    const result = spawnSync("bash", [resolve("scripts/provision-e2e-user.sh")], {
      encoding: "utf8",
      env: { ...process.env, PATH: `${root}:${process.env.PATH}`, SUPABASE_FUNCTIONS_URL: "https://example.invalid", E2E_PROVISION_TOKEN: "test-only-not-a-secret", GITHUB_ENV: output, PROVISION_FIXTURE: join(root, "response.json") },
    });
    check(result, existsSync(output) ? readFileSync(output, "utf8") : "");
  } finally { rmSync(root, { recursive: true, force: true }); }
}

describe("CI provisioning response validation", () => {
  it("exports the dedicated CI account after validating the response", () => {
    provision({ email: "e2e-admin@ci.local", password: "fixture-password-only" }, (result, output) => {
      expect(result.status).toBe(0);
      expect(output).toBe("E2E_ADMIN_EMAIL=e2e-admin@ci.local\nE2E_ADMIN_PASSWORD=fixture-password-only\n");
    });
  });
  it("rejects any account other than the dedicated CI account", () => {
    provision({ email: "other@example.com", password: "fixture-password-only" }, (result, output) => {
      expect(result.status).not.toBe(0); expect(output).toBe("");
    });
  });
  it("rejects a missing password without writing credentials", () => {
    provision({ email: "e2e-admin@ci.local" }, (result, output) => {
      expect(result.status).not.toBe(0); expect(output).toBe("");
    });
  });
  it("rejects newline injection into the Actions environment file", () => {
    provision({ email: "e2e-admin@ci.local", password: "fixture\nOTHER=value" }, (result, output) => {
      expect(result.status).not.toBe(0); expect(output).toBe("");
    });
  });
});