#!/usr/bin/env node
/**
 * Reads one or more `failure-summary.json` files produced by the
 * captureArtifacts fixture and prints the key convergence metrics plus
 * direct paths to the associated trace.zip, network.har, and
 * screenshots.
 *
 * Usage:
 *   node scripts/print-failure-summary.mjs                        # scans test-results/**
 *   node scripts/print-failure-summary.mjs path/to/failure-summary.json [...more]
 *   node scripts/print-failure-summary.mjs --github               # emit ::error:: annotations
 *   node scripts/print-failure-summary.mjs --json                 # structured output on stdout
 *   node scripts/print-failure-summary.mjs --json --fail-on-any   # non-zero exit on failures
 *   node scripts/print-failure-summary.mjs --cycle 3              # target an explicit cycle
 *   node scripts/print-failure-summary.mjs --bundle-dir out/      # write per-cycle bundles
 *   node scripts/print-failure-summary.mjs --validate-only        # schema gate, non-zero on error
 *   node scripts/print-failure-summary.mjs --csv divergences.csv  # CSV of divergences
 *   node scripts/print-failure-summary.mjs --validate-many a.json b.json  # per-file pass/fail report
 *   node scripts/print-failure-summary.mjs --report-json validation-report.json
 *   node scripts/print-failure-summary.mjs --validate-many cycle-3-bundle.txt  # bundle from summary.html
 *   node scripts/print-failure-summary.mjs --annotate-from validation-report.json --github
 *   node scripts/print-failure-summary.mjs --annotate-from validation-report.json --annotations-json annotations.json
 *   node scripts/print-failure-summary.mjs --annotate-from validation-report.json --annotations-json-summary annotations.md
 *   node scripts/print-failure-summary.mjs --validate-many b.txt --schema-version 2  # force strict v2
 *   node scripts/print-failure-summary.mjs --validate-many out/ --sort-paths  # deterministic ordering
 *   node scripts/print-failure-summary.mjs --validate-only --no-migrate  # disable v1→v2 migration

 *
 * `--json` prints a JSON document (never mixed with the human-readable
 * table) so CI steps can `jq` the failing cycle, deltas, and artifact
 * paths without re-parsing text. `--github` still emits annotations to
 * stdout and can be combined with `--json` — the JSON document is
 * printed first, annotations after.
 *
 * Both `failure-summary.json` and `cycle-events.json` are schema-checked
 * before use so a malformed/partial artifact fails fast with a precise
 * message instead of surfacing as `undefined` deep in the output.
 *
 * Exit code is 0 even when failures are found — this script is a
 * reporter, not a gate. CI can flip that with `--fail-on-any`.
 */
import { readFile, readdir, stat, mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, basename } from "node:path";

/**
 * Parse CLI args. Exported so the vitest suite can exercise the same
 * option parser without spawning a subprocess.
 */
export function parseArgs(argv) {
  const valueOf = (name) => {
    const inline = argv.find((a) => a.startsWith(`${name}=`));
    if (inline) return inline.slice(name.length + 1);
    const i = argv.indexOf(name);
    if (i !== -1 && argv[i + 1] && !argv[i + 1].startsWith("--")) return argv[i + 1];
    return undefined;
  };
  const rawCycle = valueOf("--cycle");
  const cycle = rawCycle === undefined ? null : Number(rawCycle);
  if (rawCycle !== undefined && !Number.isFinite(cycle)) {
    throw new Error(`--cycle expects a number, received "${rawCycle}"`);
  }
  const bundleDir = valueOf("--bundle-dir") ?? null;
  const hasFlag = (name) => argv.some((a) => a === name || a.startsWith(`${name}=`));
  const csvArg = hasFlag("--csv") ? (valueOf("--csv") ?? "-") : null;
  const reportJson = hasFlag("--report-json") ? (valueOf("--report-json") ?? "validation-report.json") : null;
  const annotateFrom = hasFlag("--annotate-from") ? (valueOf("--annotate-from") ?? "validation-report.json") : null;
  const annotationsJson = hasFlag("--annotations-json") ? (valueOf("--annotations-json") ?? "annotations.json") : null;
  // Human-readable twin of --annotations-json. Defaults next to the JSON
  // file (annotations.json → annotations.md) so CI can upload both.
  const annotationsSummary = hasFlag("--annotations-json-summary")
    ? (valueOf("--annotations-json-summary") ??
      (annotationsJson ? annotationsJson.replace(/\.json$/i, "") + ".md" : "annotations.md"))
    : null;
  // --schema-version N: validate every document strictly as version N,
  // ignoring (and reporting on) whatever `schemaVersion` it declares.
  const rawSchemaVersion = valueOf("--schema-version");
  const schemaVersion = rawSchemaVersion === undefined ? null : Number(rawSchemaVersion);
  if (
    rawSchemaVersion !== undefined &&
    (!Number.isInteger(schemaVersion) || schemaVersion < 1 || schemaVersion > CURRENT_SCHEMA_VERSION)
  ) {
    throw new Error(
      `--schema-version expects an integer between 1 and ${CURRENT_SCHEMA_VERSION}, received "${rawSchemaVersion}"`,
    );
  }
  const consumed = new Set();
  for (const name of [
    "--cycle",
    "--bundle-dir",
    "--csv",
    "--report-json",
    "--annotate-from",
    "--annotations-json",
    "--annotations-json-summary",
    "--schema-version",
  ]) {
    const i = argv.indexOf(name);
    if (i !== -1 && argv[i + 1] && !argv[i + 1].startsWith("--")) consumed.add(argv[i + 1]);
  }
  return {
    useGithub: hasFlag("--github") || process.env.GITHUB_ACTIONS === "true",
    jsonMode: hasFlag("--json"),
    failOnAny: hasFlag("--fail-on-any"),
    cycle,
    bundleDir,
    csv: csvArg,
    reportJson,
    annotateFrom,
    annotationsJson,
    annotationsSummary,
    schemaVersion,
    // Deterministic ordering of files and error paths, so a CI diff of two
    // validation reports is stable across platforms and filesystem order.
    sortPaths: hasFlag("--sort-paths"),
    migrate: !hasFlag("--no-migrate"),
    validateOnly: hasFlag("--validate-only") || hasFlag("--validate-many") || reportJson !== null,
    paths: argv.filter((a) => !a.startsWith("--") && !consumed.has(a)),
  };


}

// ---------------------------------------------------------------------
// Schema validation. Deliberately hand-rolled (no runtime dependency in
// a CI-only script) but strict: every field the reporter reads is
// declared here with its expected type, and violations are reported all
// at once with a JSON-pointer-ish path.
// ---------------------------------------------------------------------

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * Current schema version emitted by the captureArtifacts fixture.
 * Artifacts written before versioning existed have no `schemaVersion`
 * field and are treated as version 1 (legacy, relaxed requirements).
 */
export const CURRENT_SCHEMA_VERSION = 2;

/**
 * Required fields per schema version. Version N inherits everything
 * from the versions below it, so older artifacts keep validating while
 * newer ones are held to the stricter contract.
 */
const SCHEMA_REQUIREMENTS = {
  "failure-summary": {
    1: [["runCorrelationId", "string"], ["specFile", "string"], ["testTitle", "string"]],
    2: [["schemaVersion", "number"], ["testId", "string"], ["status", "string"], ["attempt", "number"]],
  },
  "cycle-events": {
    1: [["runCorrelationId", "string"]],
    2: [["schemaVersion", "number"], ["testId", "string"], ["testTitle", "string"]],
  },
};

/**
 * Resolve the declared schema version of a document.
 * Missing → 1 (legacy). Newer-than-known → clamped to current, with a
 * warning, so a future producer never hard-fails an older printer.
 *
 * `forceVersion` (CLI: `--schema-version N`) pins validation to version N
 * regardless of what the document declares — the whole point is to hold a
 * bundle to v2 even when `schemaVersion` is missing, wrong-typed, or
 * inconsistent between the two embedded documents. The declared value is
 * still reported (and disagreements surface as warnings) so the override
 * never hides what the artifact actually claimed.
 */
export function resolveSchemaVersion(doc, kind, { forceVersion = null } = {}) {
  const warnings = [];
  const raw = doc?.schemaVersion;
  const declared =
    typeof raw === "number" && Number.isInteger(raw) && raw >= 1 ? raw : raw === undefined ? null : raw;
  if (forceVersion !== null) {
    if (raw === undefined || raw === null) {
      warnings.push(`${kind}: no schemaVersion field — forced to v${forceVersion} by --schema-version`);
    } else if (declared !== forceVersion) {
      warnings.push(
        `${kind}: declared schemaVersion ${JSON.stringify(raw)} overridden — validating strictly as v${forceVersion}`,
      );
    }
    return { version: forceVersion, declared: raw === undefined ? null : raw, warnings, forced: true };
  }
  if (raw === undefined || raw === null) {
    warnings.push(`${kind}: no schemaVersion field — treating as legacy v1`);
    return { version: 1, declared: null, warnings };
  }
  if (typeof raw !== "number" || !Number.isInteger(raw) || raw < 1) {
    return { version: 1, declared: raw, warnings, invalid: true };
  }
  if (raw > CURRENT_SCHEMA_VERSION) {
    warnings.push(
      `${kind}: schemaVersion ${raw} is newer than this printer supports (${CURRENT_SCHEMA_VERSION}) — validating against v${CURRENT_SCHEMA_VERSION}`,
    );
    return { version: CURRENT_SCHEMA_VERSION, declared: raw, warnings };
  }
  return { version: raw, declared: raw, warnings };
}

function requiredForVersion(kind, version) {
  const table = SCHEMA_REQUIREMENTS[kind];
  const out = [];
  for (let v = 1; v <= version; v++) out.push(...(table[v] ?? []));
  return out;
}

function checkField(errors, obj, path, key, type, { required = false } = {}) {
  const v = obj?.[key];
  const at = `${path}.${key}`;
  if (v === undefined || v === null) {
    if (required) errors.push(`${at}: required ${type}, got ${v === undefined ? "undefined" : "null"}`);
    return;
  }
  const actual = Array.isArray(v) ? "array" : typeof v;
  if (type === "number" && (actual !== "number" || !Number.isFinite(v))) {
    errors.push(`${at}: expected finite number, got ${actual === "number" ? String(v) : actual}`);
  } else if (type !== "number" && actual !== type) {
    errors.push(`${at}: expected ${type}, got ${actual}`);
  }
}

/**
 * Validate a parsed `failure-summary.json` document.
 * Returns `{ valid, errors }` — exported for unit tests.
 */
export function validateFailureSummary(doc, label = "failure-summary.json", { forceVersion = null } = {}) {
  const errors = [];
  if (!isObj(doc)) return { valid: false, errors: [`${label}: expected a JSON object at the root`] };

  const { version, declared, warnings, invalid, forced } = resolveSchemaVersion(doc, label, { forceVersion });
  if (invalid) errors.push(`${label}.schemaVersion: expected positive integer, got ${JSON.stringify(declared)}`);
  const required = new Set(requiredForVersion("failure-summary", version).map(([k]) => k));
  for (const [key, type] of requiredForVersion("failure-summary", version)) {
    checkField(errors, doc, label, key, type, { required: true });
  }
  for (const [key, type] of [["testId", "string"], ["status", "string"], ["attempt", "number"], ["durationMs", "number"], ["project", "string"]]) {
    if (!required.has(key)) checkField(errors, doc, label, key, type);
  }

  if (doc.artifacts !== undefined && doc.artifacts !== null) {
    if (!isObj(doc.artifacts)) {
      errors.push(`${label}.artifacts: expected object, got ${Array.isArray(doc.artifacts) ? "array" : typeof doc.artifacts}`);
    } else {
      const a = `${label}.artifacts`;
      for (const k of ["trace", "har", "timeline", "console", "websocket", "cycleEvents", "summaryHtml"]) {
        checkField(errors, doc.artifacts, a, k, "string");
      }
      if (doc.artifacts.screenshots !== undefined && doc.artifacts.screenshots !== null) {
        if (!Array.isArray(doc.artifacts.screenshots)) {
          errors.push(`${a}.screenshots: expected array of strings`);
        } else {
          doc.artifacts.screenshots.forEach((s, i) => {
            if (typeof s !== "string") errors.push(`${a}.screenshots[${i}]: expected string, got ${typeof s}`);
          });
        }
      }
    }
  }

  if (doc.convergence !== undefined && doc.convergence !== null) {
    if (!isObj(doc.convergence)) {
      errors.push(`${label}.convergence: expected object or null`);
    } else {
      const c = `${label}.convergence`;
      for (const k of ["expectedRows", "actualRows", "expectedHeaderTotal", "actualHeaderTotal"]) {
        checkField(errors, doc.convergence, c, k, "number", { required: true });
      }
      checkField(errors, doc.convergence, c, "cycle", "number");
      checkField(errors, doc.convergence, c, "message", "string");
    }
  }

  return { valid: errors.length === 0, errors, version, declaredVersion: declared, warnings, forcedVersion: forced ? version : null };
}

/**
 * Validate a parsed `cycle-events.json` document.
 */
export function validateCycleEvents(doc, label = "cycle-events.json", { forceVersion = null } = {}) {
  const errors = [];
  if (!isObj(doc)) return { valid: false, errors: [`${label}: expected a JSON object at the root`] };
  const { version, declared, warnings, invalid, forced } = resolveSchemaVersion(doc, label, { forceVersion });
  if (invalid) errors.push(`${label}.schemaVersion: expected positive integer, got ${JSON.stringify(declared)}`);
  const required = new Set(requiredForVersion("cycle-events", version).map(([k]) => k));
  for (const [key, type] of requiredForVersion("cycle-events", version)) {
    checkField(errors, doc, label, key, type, { required: true });
  }
  for (const [key, type] of [["testId", "string"], ["testTitle", "string"]]) {
    if (!required.has(key)) checkField(errors, doc, label, key, type);
  }
  checkField(errors, doc, label, "convergenceCycle", "number");
  if (!Array.isArray(doc.cycles)) {
    errors.push(`${label}.cycles: expected array, got ${doc.cycles === undefined ? "undefined" : typeof doc.cycles}`);
  } else {
    doc.cycles.forEach((c, i) => {
      const at = `${label}.cycles[${i}]`;
      if (!isObj(c)) {
        errors.push(`${at}: expected object`);
        return;
      }
      checkField(errors, c, at, "cycle", "number", { required: true });
      checkField(errors, c, at, "eventCount", "number");
      if (c.events !== undefined && !Array.isArray(c.events)) errors.push(`${at}.events: expected array`);
      // `kinds` is a count map ({ "WS-OPEN": 3 }) as written by the
      // captureArtifacts fixture — an object, never an array.
      if (c.kinds !== undefined && !isObj(c.kinds)) {
        errors.push(`${at}.kinds: expected object, got ${Array.isArray(c.kinds) ? "array" : typeof c.kinds}`);
      }
    });
  }
  return { valid: errors.length === 0, errors, version, declaredVersion: declared, warnings, forcedVersion: forced ? version : null };
}

// ---------------------------------------------------------------------
// Legacy migration (v1 → v2). Applied before validation so an older
// artifact can still be reported on, while every assumed/defaulted
// field is recorded and surfaced in the report.
// ---------------------------------------------------------------------

/**
 * Migrate a legacy document up to CURRENT_SCHEMA_VERSION when the
 * missing v2 fields can be derived. Never invents convergence metrics.
 * Returns `{ doc, migrations, migrated, trace }` where `migrations` is a
 * list of human-readable notes and `trace` is the structured per-path
 * record consumed by `--report-json`:
 *
 *   { path, field, action: "derived"|"defaulted"|"assumed"|"upgraded",
 *     value, sourceFields: string[], fromVersion, toVersion, reason }
 */
export function migrateDocument(doc, kind) {
  const migrations = [];
  const trace = [];
  if (!isObj(doc)) return { doc, migrations, migrated: false, trace };
  const { version, declared } = resolveSchemaVersion(doc, kind);
  if (declared !== null && version >= CURRENT_SCHEMA_VERSION) {
    return { doc, migrations, migrated: false, trace };
  }
  const out = { ...doc };
  const record = (key, value, action, sourceFields, why) => {
    out[key] = value;
    migrations.push(`${kind}.${key}: ${action} to ${JSON.stringify(value)} (${why})`);
    trace.push({
      path: `${kind}.${key}`,
      field: key,
      action,
      value,
      sourceFields,
      fromVersion: declared === null ? null : declared,
      toVersion: CURRENT_SCHEMA_VERSION,
      reason: why,
    });
  };
  // `defaulted` keeps the historical wording used by the printed report.
  const set = (key, value, why) => record(key, value, "defaulted", [], why);
  const derive = (key, value, sources, why) => record(key, value, "derived", sources, why);
  const assume = (key, value, why) => record(key, value, "assumed", [], why);

  const idSources = ["specFile", "testTitle"].filter((f) => typeof out[f] === "string" && out[f]);
  const derivedId =
    typeof out.testId === "string" && out.testId
      ? out.testId
      : idSources.map((f) => out[f]).join(" › ");

  if (typeof out.testId !== "string" || !out.testId) {
    if (derivedId) derive("testId", derivedId, idSources, "derived from specFile/testTitle");
  }

  if (kind === "failure-summary") {
    if (typeof out.status !== "string" || !out.status) {
      assume("status", "failed", "legacy summaries were only written on failure");
    }
    if (typeof out.attempt !== "number" || !Number.isFinite(out.attempt)) {
      set("attempt", 0, "legacy artifacts did not record retry attempts");
    }
  } else if (kind === "cycle-events") {
    if (typeof out.testTitle !== "string" || !out.testTitle) {
      if (typeof out.testId === "string" && out.testId) {
        derive("testTitle", out.testId.split(" › ").pop(), ["testId"], "derived from testId");
      }
    }
  }

  if (migrations.length === 0 && declared !== null) {
    return { doc, migrations, migrated: false, trace };
  }
  out.schemaVersion = CURRENT_SCHEMA_VERSION;
  const versionNote = `${kind}.schemaVersion: ${declared === null ? "undeclared (legacy v1)" : `v${declared}`} → v${CURRENT_SCHEMA_VERSION}`;
  migrations.push(versionNote);
  trace.push({
    path: `${kind}.schemaVersion`,
    field: "schemaVersion",
    action: "upgraded",
    value: CURRENT_SCHEMA_VERSION,
    sourceFields: declared === null ? [] : ["schemaVersion"],
    fromVersion: declared === null ? null : declared,
    toVersion: CURRENT_SCHEMA_VERSION,
    reason: declared === null ? "undeclared schemaVersion treated as legacy v1" : `upgraded from v${declared}`,
  });
  return { doc: out, migrations, migrated: true, trace };
}

// ---------------------------------------------------------------------
// Cycle bundles. summary.html emits a single `cycle-<n>-bundle.txt`
// with `===== SECTION =====` headers; `--bundle-dir` writes a directory
// with a bundle-manifest.json. Both can be fed to --validate-many so a
// downloaded bundle is checked as a unit (summary + cycle events).
// ---------------------------------------------------------------------

/** Split a bundle text file into `{ [sectionTitle]: body }`. */
export function parseBundleSections(text) {
  const sections = {};
  let current = null;
  const buf = [];
  const flush = () => {
    if (current !== null) sections[current] = buf.join("\n").trim();
    buf.length = 0;
  };
  for (const line of String(text ?? "").split("\n")) {
    const m = /^=====\s+(.*?)\s+=====$/.exec(line.trim());
    if (m) {
      flush();
      current = m[1];
    } else if (current !== null) {
      buf.push(line);
    }
  }
  flush();
  return sections;
}

/**
 * Pull the embedded JSON documents out of a downloaded cycle bundle.
 * Returns `{ docs: { "failure-summary"?, "cycle-events"? }, errors }`.
 */
export function extractBundleDocuments(text) {
  const sections = parseBundleSections(text);
  const docs = {};
  const errors = [];
  const pick = (kind, file) => {
    const title = Object.keys(sections).find((t) => t.includes(file));
    if (!title) return;
    const body = sections[title];
    if (!body || /^\(unavailable/.test(body)) {
      errors.push(`${file}: section present but empty (open summary.html over http to include it)`);
      return;
    }
    try { docs[kind] = JSON.parse(body); }
    catch (e) { errors.push(`${file}: not valid JSON: ${e.message}`); }
  };
  pick("failure-summary", "failure-summary.json");
  pick("cycle-events", "cycle-events.json");
  return { docs, errors, sections };
}

/** True when a path looks like a downloaded bundle text file. */
export function isBundlePath(p) {
  return /bundle.*\.txt$/i.test(basename(p));
}

/**
 * Validate the two JSON documents embedded in a downloaded cycle bundle
 * together, so a bundle handed to `--validate-many` is checked as a unit.
 */
export async function validateBundle(bundlePath, { migrate = true, forceVersion = null } = {}) {
  const label = relative(process.cwd(), bundlePath);
  const raw = await readFile(bundlePath, "utf8").catch(() => null);
  if (raw === null) {
    return [{ file: label, kind: "cycle-bundle", valid: false, errors: ["file not found"], warnings: [], migrations: [], migrationTrace: [] }];
  }
  const { docs, errors } = extractBundleDocuments(raw);
  const results = [];
  for (const e of errors) {
    results.push({ file: label, kind: "cycle-bundle", valid: false, errors: [e], warnings: [], migrations: [], migrationTrace: [] });
  }
  const validators = {
    "failure-summary": validateFailureSummary,
    "cycle-events": validateCycleEvents,
  };
  for (const kind of ["failure-summary", "cycle-events"]) {
    const entry = `${label}#${kind}.json`;
    let doc = docs[kind];
    if (doc === undefined) {
      results.push({
        file: entry,
        kind,
        valid: false,
        errors: [`${kind}.json: missing from bundle — regenerate it from summary.html`],
        warnings: [],
        migrations: [],
        migrationTrace: [],
      });
      continue;
    }
    let migrations = [];
    let migrationTrace = [];
    let migrated = false;
    if (migrate) {
      const m = migrateDocument(doc, kind);
      doc = m.doc;
      migrations = m.migrations;
      migrationTrace = m.trace;
      migrated = m.migrated;
    }
    const res = validators[kind](doc, entry, { forceVersion });
    results.push({
      file: entry,
      kind,
      bundle: label,
      valid: res.valid,
      version: res.version,
      declaredVersion: res.declaredVersion ?? null,
      forcedVersion: res.forcedVersion ?? null,
      migrated,
      migrations,
      migrationTrace,
      errors: res.errors,
      warnings: res.warnings ?? [],
    });
  }
  return results;
}



class SchemaError extends Error {
  constructor(file, errors) {
    super(`Invalid ${basename(file)} (${errors.length} problem${errors.length === 1 ? "" : "s"}):\n  - ${errors.join("\n  - ")}`);
    this.name = "SchemaError";
    this.file = file;
    this.errors = errors;
  }
}

async function walk(dir, out = []) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return out; }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) await walk(p, out);
    else if (e.isFile() && e.name === "failure-summary.json") out.push(p);
  }
  return out;
}

async function resolveInputs(paths) {
  if (paths.length === 0) return walk(resolve("test-results"));
  const out = [];
  for (const p of paths) {
    const st = await stat(p).catch(() => null);
    if (!st) continue;
    if (st.isDirectory()) await walk(p, out);
    else out.push(p);
  }
  return out;
}

function pad(s, n) { return String(s).padEnd(n); }

/**
 * Stable, ordered list of metric divergences. Downstream consumers can
 * rely on the key names and the array order never changing, even when a
 * metric happens to match.
 */
export function computeDivergences(convergence) {
  if (!convergence) return [];
  const mk = (key, label, expected, actual) => ({
    key,
    label,
    expected,
    actual,
    delta: actual - expected,
    diverged: actual !== expected,
  });
  return [
    mk("supplierRows", "supplier rows", convergence.expectedRows, convergence.actualRows),
    mk("headerTotal", "header total", convergence.expectedHeaderTotal, convergence.actualHeaderTotal),
  ];
}

/**
 * Compute expected/actual deltas and pick which metric diverged most.
 * Exported for unit tests: given a `convergence` block, the annotation
 * layer and the JSON output both derive from this so they can never
 * drift apart.
 */
export function computeDeltas(convergence) {
  if (!convergence) return null;
  const divergences = computeDivergences(convergence);
  const rowsDelta = divergences[0].delta;
  const headerDelta = divergences[1].delta;
  const rowsAbs = Math.abs(rowsDelta);
  const headerAbs = Math.abs(headerDelta);
  let worstMetric = "none";
  let worstDelta = 0;
  if (rowsAbs === 0 && headerAbs === 0) {
    worstMetric = "none";
  } else if (rowsAbs >= headerAbs) {
    worstMetric = "supplierRows";
    worstDelta = rowsDelta;
  } else {
    worstMetric = "headerTotal";
    worstDelta = headerDelta;
  }
  return { rowsDelta, headerDelta, worstMetric, worstDelta, divergences, topMetric: worstMetric };
}

/**
 * Build the structured record consumed by `--json`. Kept pure so tests
 * can assert stable output shape without touching the filesystem.
 *
 * `options.cycle` overrides auto-detection of the failing cycle.
 */
export function buildStructuredRecord(summary, jsonPath, options = {}) {
  const { valid, errors, warnings } = validateFailureSummary(summary, relative(process.cwd(), jsonPath));
  if (!valid) throw new SchemaError(jsonPath, errors);

  const schemaVersion = summary.schemaVersion ?? 1;
  const dir = dirname(jsonPath);
  const rel = (f) => (f ? relative(process.cwd(), join(dir, f)) : null);
  const a = summary.artifacts ?? {};
  const c = summary.convergence ?? null;
  const deltas = computeDeltas(c);
  const requestedCycle = options.cycle ?? null;
  return {
    summaryPath: relative(process.cwd(), jsonPath),
    schemaVersion,
    schemaWarnings: warnings ?? [],
    runCorrelationId: summary.runCorrelationId ?? null,
    specFile: summary.specFile ?? null,
    testTitle: summary.testTitle ?? null,
    testId: summary.testId ?? null,
    attempt: summary.attempt ?? null,
    status: summary.status ?? "unknown",
    failingCycle: requestedCycle ?? c?.cycle ?? null,
    cycleSource: requestedCycle !== null ? "cli" : c?.cycle != null ? "auto" : "none",
    requestedCycle,
    convergence: c,
    deltas,
    divergences: deltas?.divergences ?? [],
    topMetric: deltas?.worstMetric ?? "none",
    artifacts: {
      trace: rel(a.trace),
      har: rel(a.har),
      timeline: rel(a.timeline),
      console: rel(a.console),
      websocket: rel(a.websocket),
      cycleEvents: rel(a.cycleEvents),
      summaryHtml: rel(a.summaryHtml),
      screenshots: Array.isArray(a.screenshots) ? a.screenshots.map((s) => rel(s)) : [],
    },
  };
}

/**
 * Extract a single cycle's events out of a validated cycle-events doc.
 */
export function selectCycle(cycleDoc, cycle) {
  const { valid, errors } = validateCycleEvents(cycleDoc);
  if (!valid) throw new SchemaError("cycle-events.json", errors);
  const found = cycleDoc.cycles.find((c) => c.cycle === cycle);
  return found ?? null;
}


// ---------------------------------------------------------------------
// CSV export (--csv). One row per metric divergence so CI dashboards can
// ingest the numbers without touching JSON. Column order is stable.
// ---------------------------------------------------------------------

export const CSV_COLUMNS = [
  "runCorrelationId",
  "specFile",
  "testTitle",
  "attempt",
  "cycle",
  "metricKey",
  "expected",
  "actual",
  "delta",
  "diverged",
  "topMetric",
  "summaryPath",
];

function csvCell(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Build the CSV body (including the header row) for a list of records
 * produced by `buildStructuredRecord`. Exported for unit tests.
 */
export function buildDivergencesCsv(records) {
  const lines = [CSV_COLUMNS.join(",")];
  for (const r of records) {
    for (const d of r.divergences ?? []) {
      lines.push(
        [
          r.runCorrelationId,
          r.specFile,
          r.testTitle,
          r.attempt,
          r.failingCycle,
          d.key,
          d.expected,
          d.actual,
          d.delta,
          d.diverged,
          r.topMetric,
          r.summaryPath,
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  return lines.join("\n") + "\n";
}

/**
 * Validate a failure-summary.json file and its sibling cycle-events.json
 * without producing any report. Returns a per-file result used by
 * `--validate-only`.
 *
 * When `migrate` is true (default) legacy v1 documents are upgraded to v2
 * in memory before validation, and every assumed/defaulted field is
 * reported back on the result as `migrations`.
 */
export async function validateArtifactPair(summaryPath, { migrate = true, forceVersion = null } = {}) {
  const results = [];
  const check = async (file, validator, optional, kind) => {
    const label = relative(process.cwd(), file);
    const raw = await readFile(file, "utf8").catch(() => null);
    if (raw === null) {
      if (!optional) results.push({ file: label, kind, valid: false, errors: ["file not found"], warnings: [], migrations: [] });
      return;
    }
    let doc;
    try { doc = JSON.parse(raw); }
    catch (e) { results.push({ file: label, kind, valid: false, errors: [`not valid JSON: ${e.message}`], warnings: [], migrations: [] }); return; }
    let migrations = [];
    let migrationTrace = [];
    let migrated = false;
    if (migrate) {
      const m = migrateDocument(doc, kind);
      doc = m.doc;
      migrations = m.migrations;
      migrationTrace = m.trace;
      migrated = m.migrated;
    }
    const res = validator(doc, label, { forceVersion });
    results.push({
      file: label,
      kind,
      valid: res.valid,
      version: res.version,
      declaredVersion: res.declaredVersion ?? null,
      forcedVersion: res.forcedVersion ?? null,
      migrated,
      migrations,
      migrationTrace,
      errors: res.errors,
      warnings: res.warnings ?? [],
    });

  };
  await check(summaryPath, validateFailureSummary, false, "failure-summary");
  await check(join(dirname(summaryPath), "cycle-events.json"), validateCycleEvents, true, "cycle-events");
  return results;
}


function printSummary(record, useGithub) {
  const a = record.artifacts;
  const c = record.convergence;
  const d = record.deltas;
  const show = (v) => (v ?? "—");
  console.log("");
  console.log("═".repeat(78));
  console.log(`✗ ${record.testTitle}`);
  console.log(`  spec:    ${record.specFile}`);
  console.log(`  run:     ${record.runCorrelationId}  attempt=${record.attempt}  status=${record.status}`);
  if (c && d) {
    const sign = (n) => (n >= 0 ? `+${n}` : String(n));
    console.log(`  cycle:   ${record.failingCycle ?? "—"} (${record.cycleSource})   message: ${c.message || "—"}`);
    console.log(`  worst:   ${d.worstMetric} (${sign(d.worstDelta)})`);
    console.log(`  ${pad("metric", 22)} ${pad("expected", 10)} ${pad("actual", 10)} delta`);
    for (const m of d.divergences) {
      console.log(`  ${pad(m.label, 22)} ${pad(m.expected, 10)} ${pad(m.actual, 10)} ${sign(m.delta)}`);
    }
  } else {
    console.log("  (no convergence metrics captured for this failure)");
  }
  console.log("  artifacts:");
  console.log(`    trace       → ${show(a.trace)}`);
  console.log(`    network HAR → ${show(a.har)}`);
  console.log(`    timeline    → ${show(a.timeline)}`);
  console.log(`    console     → ${show(a.console)}`);
  console.log(`    websocket   → ${show(a.websocket)}`);
  console.log(`    cycle-events→ ${show(a.cycleEvents)}`);
  console.log(`    summary.html→ ${show(a.summaryHtml)}`);
  if (a.screenshots.length) {
    console.log("    screenshots:");
    for (const s of a.screenshots) console.log(`      - ${s}`);
  }

  if (useGithub) printSummaryAnnotationsOnly(record);
}

async function loadRecord(f, options) {
  const body = await readFile(f, "utf8");
  let summary;
  try { summary = JSON.parse(body); }
  catch (e) { throw new SchemaError(f, [`not valid JSON: ${e.message}`]); }
  return { summary, record: buildStructuredRecord(summary, f, options) };
}

/**
 * Write a per-cycle filtered bundle next to (or into) `bundleDir`:
 * the same artifact set summary.html's cycle selector exposes —
 * filtered console/WS/REST lines, the cycle's events JSON, plus the
 * HAR and timeline for the run. CI zips this directory as one artifact.
 */
async function writeCycleBundle(record, bundleDir, cycle) {
  if (cycle === null || cycle === undefined) return null;
  const dir = dirname(join(process.cwd(), record.summaryPath));
  const target = join(bundleDir, `cycle-${cycle}__${(record.testId || "test").slice(0, 24)}`);
  await mkdir(target, { recursive: true });

  const written = [];
  const copyIfExists = async (relPath, name) => {
    if (!relPath) return;
    const body = await readFile(relPath).catch(() => null);
    if (body === null) return;
    await writeFile(join(target, name), body);
    written.push(name);
  };

  // Filtered text logs — keep only lines tagged with this cycle.
  const filterLines = async (relPath, name) => {
    if (!relPath) return;
    const body = await readFile(relPath, "utf8").catch(() => null);
    if (body === null) return;
    const tag = `CYCLE=${cycle}`;
    const lines = body.split("\n").filter((l) => l.includes(tag));
    await writeFile(join(target, name), lines.join("\n") + "\n");
    written.push(name);
  };

  await filterLines(record.artifacts.console, `console.cycle-${cycle}.log`);
  await filterLines(record.artifacts.websocket, `websocket.cycle-${cycle}.log`);
  await filterLines(record.artifacts.timeline, `timeline.cycle-${cycle}.txt`);
  await copyIfExists(record.artifacts.har, "network.har");
  await copyIfExists(record.artifacts.summaryHtml, "summary.html");

  // Cycle-events, narrowed to the selected cycle (schema-validated).
  if (record.artifacts.cycleEvents) {
    const raw = await readFile(record.artifacts.cycleEvents, "utf8").catch(() => null);
    if (raw !== null) {
      let doc;
      try { doc = JSON.parse(raw); }
      catch (e) { throw new SchemaError(record.artifacts.cycleEvents, [`not valid JSON: ${e.message}`]); }
      const selected = selectCycle(doc, cycle);
      await writeFile(
        join(target, `cycle-events.cycle-${cycle}.json`),
        JSON.stringify({ runCorrelationId: doc.runCorrelationId, testId: doc.testId, cycle, found: Boolean(selected), events: selected?.events ?? [] }, null, 2),
      );
      written.push(`cycle-events.cycle-${cycle}.json`);
    }
  }

  await writeFile(
    join(target, "bundle-manifest.json"),
    JSON.stringify({ cycle, source: record.summaryPath, runCorrelationId: record.runCorrelationId, testTitle: record.testTitle, files: written }, null, 2),
  );
  void dir;
  return relative(process.cwd(), target);
}

export const VALIDATION_REPORT_VERSION = 1;

/** Split "path: message" error strings into structured entries. */
export function parseErrorPaths(errors = []) {
  return errors.map((e) => {
    const i = e.indexOf(": ");
    const path = i > 0 ? e.slice(0, i) : null;
    const message = i > 0 ? e.slice(i + 2) : e;
    return { path, message, missing: /^required /.test(message) || message === "file not found" };
  });
}

/**
 * Build the structured validation result consumed by CI (`--report-json`)
 * from per-summary `validateArtifactPair` results.
 */
export function buildValidationReport(perFile) {
  const files = [];
  for (const { summary, results } of perFile) {
    for (const r of results) {
      const entries = parseErrorPaths(r.errors);
      files.push({
        summary,
        file: r.file,
        kind: r.kind ?? null,
        status: r.valid ? "pass" : "fail",
        schemaVersion: r.version ?? null,
        declaredSchemaVersion: r.declaredVersion ?? null,
        forcedSchemaVersion: r.forcedVersion ?? null,
        failingSchemaVersion: r.valid ? null : (r.declaredVersion ?? null),
        source: r.bundle ? "cycle-bundle" : "artifact",
        bundle: r.bundle ?? null,
        migrated: Boolean(r.migrated),
        migrations: r.migrations ?? [],
        migrationTrace: (r.migrationTrace ?? []).map((t) => ({
          path: t.path,
          field: t.field,
          action: t.action,
          value: t.value,
          sourceFields: t.sourceFields ?? [],
          fromVersion: t.fromVersion ?? null,
          toVersion: t.toVersion ?? null,
          reason: t.reason ?? null,
        })),
        missingPaths: entries.filter((e) => e.missing && e.path).map((e) => e.path),
        invalidPaths: entries.filter((e) => !e.missing && e.path).map((e) => e.path),
        errors: entries,
        warnings: r.warnings ?? [],
      });

    }
  }
  const failed = files.filter((f) => f.status === "fail");
  return {
    reportVersion: VALIDATION_REPORT_VERSION,
    generatedAt: new Date().toISOString(),
    totalSummaries: perFile.length,
    totalFiles: files.length,
    passedFiles: files.length - failed.length,
    failedFiles: failed.length,
    migratedFiles: files.filter((f) => f.migrated).length,
    ok: failed.length === 0,
    files,
  };
}

/**
 * Force a deterministic order on a validation report (`--sort-paths`).
 *
 * Filesystem scan order, glob expansion and `readdir` all differ between
 * Linux/macOS/Windows runners, which makes a raw `validation-report.json`
 * diff noisy even when nothing about the failures changed. This sorts:
 *   - files by (summary, file, kind) using a locale-independent compare,
 *   - each file's `errors` by (path, message),
 *   - `missingPaths` / `invalidPaths` alphabetically (deduplicated),
 *   - `migrationTrace` by path, and `warnings` alphabetically.
 * Pure: returns a new document, never mutates the input.
 */
export function sortValidationReport(report) {
  if (!report || !Array.isArray(report.files)) return report;
  const cmp = (a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0);
  const by = (...keys) => (a, b) => {
    for (const k of keys) {
      const c = cmp(a?.[k] ?? "", b?.[k] ?? "");
      if (c !== 0) return c;
    }
    return 0;
  };
  const uniqSorted = (xs) => [...new Set(xs ?? [])].sort(cmp);
  const files = [...report.files]
    .map((f) => ({
      ...f,
      errors: [...(f.errors ?? [])].sort(by("path", "message")),
      missingPaths: uniqSorted(f.missingPaths),
      invalidPaths: uniqSorted(f.invalidPaths),
      migrationTrace: [...(f.migrationTrace ?? [])].sort(by("path", "action")),
      migrations: uniqSorted(f.migrations),
      warnings: uniqSorted(f.warnings),
    }))
    .sort(by("summary", "file", "kind"));
  return { ...report, sorted: true, files };
}

/**
 * Build GitHub Actions annotation lines straight from a validation
 * report document. CI consumes the `--report-json` file with
 * `--annotate-from` instead of re-deriving annotations from text output,
 * so the annotations and the machine-readable report can never drift.
 */
export function buildAnnotationsFromReport(report) {
  const lines = [];
  const esc = (s) => String(s ?? "").replace(/\r?\n/g, " ").replace(/::/g, ":");
  for (const f of report?.files ?? []) {
    if (f.status !== "fail") continue;
    const first = f.errors?.[0];
    const detail = `${first?.path ? `${first.path}: ` : ""}${first?.message ?? "invalid"}`;
    const extra = (f.errors?.length ?? 0) > 1 ? ` (+${f.errors.length - 1} more)` : "";
    lines.push(
      `::error file=${esc(f.bundle ?? f.file)},title=Schema validation failed (${esc(f.kind ?? "artifact")})::${esc(detail)}${extra}`,
    );
  }
  for (const f of report?.files ?? []) {
    for (const t of f.migrationTrace ?? []) {
      if (t.action === "upgraded") continue;
      lines.push(
        `::notice file=${esc(f.bundle ?? f.file)},title=Legacy field ${esc(t.action)}::${esc(t.path)} = ${esc(JSON.stringify(t.value))}${
          (t.sourceFields ?? []).length ? ` from ${esc(t.sourceFields.join(", "))}` : ""
        } — ${esc(t.reason)}`,
      );
    }
  }
  return lines;
}

/**
 * Machine-readable twin of `buildAnnotationsFromReport`. Same ordering,
 * same content, but as structured objects so CI jobs (or a PR-comment
 * bot) can consume annotations without parsing `::error` workflow lines.
 */
export function buildAnnotationObjects(report) {
  const annotations = [];
  for (const f of report?.files ?? []) {
    if (f.status !== "fail") continue;
    const first = f.errors?.[0];
    const rest = Math.max((f.errors?.length ?? 0) - 1, 0);
    annotations.push({
      level: "error",
      file: f.bundle ?? f.file,
      artifact: f.file,
      kind: f.kind ?? "artifact",
      title: `Schema validation failed (${f.kind ?? "artifact"})`,
      message: `${first?.path ? `${first.path}: ` : ""}${first?.message ?? "invalid"}${rest ? ` (+${rest} more)` : ""}`,
      path: first?.path ?? null,
      paths: (f.errors ?? []).map((e) => e.path).filter(Boolean),
      schemaVersion: f.schemaVersion ?? null,
      declaredSchemaVersion: f.declaredSchemaVersion ?? null,
    });
  }
  for (const f of report?.files ?? []) {
    for (const t of f.migrationTrace ?? []) {
      if (t.action === "upgraded") continue;
      annotations.push({
        level: "notice",
        file: f.bundle ?? f.file,
        artifact: f.file,
        kind: f.kind ?? "artifact",
        title: `Legacy field ${t.action}`,
        message: `${t.path} = ${JSON.stringify(t.value)}${
          (t.sourceFields ?? []).length ? ` from ${t.sourceFields.join(", ")}` : ""
        } — ${t.reason}`,
        path: t.path ?? null,
        action: t.action,
        value: t.value ?? null,
        sourceFields: t.sourceFields ?? [],
        fromVersion: t.fromVersion ?? null,
        toVersion: t.toVersion ?? CURRENT_SCHEMA_VERSION,
        reason: t.reason ?? null,
      });
    }
  }
  return {
    annotationsVersion: 1,
    ok: annotations.every((a) => a.level !== "error"),
    errorCount: annotations.filter((a) => a.level === "error").length,
    noticeCount: annotations.filter((a) => a.level === "notice").length,
    annotations,
  };
}

/**
 * Human-readable twin of `--annotations-json`, written by
 * `--annotations-json-summary`. Same annotations, same order, rendered as
 * Markdown so it can be pasted into a PR comment or opened straight from
 * the CI artifact list without a JSON viewer.
 */
export function buildAnnotationsSummaryText(doc, { source = null } = {}) {
  const anns = doc?.annotations ?? [];
  const errors = anns.filter((a) => a.level === "error");
  const notices = anns.filter((a) => a.level === "notice");
  const L = [];
  L.push("# E2E artifact validation — annotations");
  L.push("");
  L.push(`- Result: **${errors.length === 0 ? "PASS" : "FAIL"}**`);
  L.push(`- Errors: ${errors.length}`);
  L.push(`- Notices (legacy migration): ${notices.length}`);
  if (source) L.push(`- Source report: \`${source}\``);
  L.push("");

  if (errors.length === 0) {
    L.push("No schema errors. Every artifact validated against the expected schema.");
  } else {
    L.push("## Errors");
    L.push("");
    for (const a of errors) {
      const ver =
        a.declaredSchemaVersion === null || a.declaredSchemaVersion === undefined
          ? `v${a.schemaVersion ?? "?"} (undeclared)`
          : `v${a.schemaVersion ?? "?"}`;
      L.push(`### \`${a.file}\` — ${a.kind} · schema ${ver}`);
      if (a.artifact && a.artifact !== a.file) L.push(`Document: \`${a.artifact}\``);
      L.push("");
      for (const p of a.paths?.length ? a.paths : [a.path].filter(Boolean)) L.push(`- \`${p}\``);
      if (!a.paths?.length && !a.path) L.push(`- ${a.message}`);
      L.push("");
      L.push(`> ${a.message}`);
      L.push("");
    }
  }

  if (notices.length) {
    L.push("## Legacy migration (v1 → v" + CURRENT_SCHEMA_VERSION + ")");
    L.push("");
    L.push("| file | path | action | value | source fields | reason |");
    L.push("| --- | --- | --- | --- | --- | --- |");
    for (const n of notices) {
      L.push(
        `| \`${n.file}\` | \`${n.path ?? "—"}\` | ${n.action ?? "—"} | \`${JSON.stringify(n.value)}\` | ${
          (n.sourceFields ?? []).length ? (n.sourceFields ?? []).map((f) => `\`${f}\``).join(", ") : "—"
        } | ${n.reason ?? "—"} |`,
      );
    }
    L.push("");
  }
  return L.join("\n") + "\n";
}

function printValidationReport(report, useGithub) {
  console.log("");
  console.log("Validation report");
  console.log("═".repeat(78));
  console.log(`  ${pad("result", 6)} ${pad("schema", 10)} file`);
  for (const f of report.files) {
    const mark = f.status === "pass" ? "✓ PASS" : "✗ FAIL";
    // v2  declared · v2* undeclared (legacy) · v2! forced via --schema-version
    const ver = `v${f.schemaVersion ?? "?"}${
      f.forcedSchemaVersion ? "!" : f.declaredSchemaVersion === null ? "*" : ""
    }`;
    console.log(`  ${pad(mark, 6)} ${pad(ver, 10)} ${f.file}${f.source === "cycle-bundle" ? "  [bundle]" : ""}`);
    for (const t of f.migrationTrace ?? []) {
      console.log(
        `         ${t.action}: ${t.path} = ${JSON.stringify(t.value)}${
          (t.sourceFields ?? []).length ? ` ← ${t.sourceFields.join(", ")}` : ""
        }`,
      );
    }
    if (!(f.migrationTrace ?? []).length) for (const m of f.migrations) console.log(`         migrated: ${m}`);
    for (const w of f.warnings) console.log(`         ! ${w}`);
    for (const e of f.errors) console.error(`         - ${e.path ? `${e.path}: ` : ""}${e.message}`);
  }
  console.log("─".repeat(78));
  console.log(
    `  ${report.passedFiles} passed, ${report.failedFiles} failed, ${report.migratedFiles} migrated (v1 → v${CURRENT_SCHEMA_VERSION}); ` +
      `* = undeclared schemaVersion, ! = forced by --schema-version${report.sorted ? "; paths sorted deterministically" : ""}`,
  );
  if (useGithub) for (const line of buildAnnotationsFromReport(report)) console.log(line);
}


async function writeValidationReport(target, report) {
  const abs = resolve(target);
  await mkdir(dirname(abs), { recursive: true }).catch(() => {});
  await writeFile(abs, JSON.stringify(report, null, 2) + "\n");
  return relative(process.cwd(), abs);
}

async function main() {

  const {
    useGithub, jsonMode, failOnAny, cycle, bundleDir, validateOnly, reportJson,
    annotateFrom, annotationsJson, annotationsSummary, schemaVersion, sortPaths, migrate, paths,
  } = parseArgs(process.argv.slice(2));
  let { csv } = parseArgs(process.argv.slice(2));

  // ------------------------------------------------------------------
  // --annotate-from: emit GitHub annotations straight from a previously
  // written --report-json document (no text re-parsing in CI).
  // ------------------------------------------------------------------
  if (annotateFrom) {
    const raw = await readFile(annotateFrom, "utf8").catch(() => null);
    if (raw === null) {
      console.error(`Validation report not found: ${annotateFrom}`);
      process.exit(failOnAny ? 1 : 0);
      return;
    }
    let report;
    try { report = JSON.parse(raw); }
    catch (e) { console.error(`Invalid validation report ${annotateFrom}: ${e.message}`); process.exit(1); return; }
    if (sortPaths) report = sortValidationReport(report);
    for (const line of buildAnnotationsFromReport(report)) console.log(line);
    if (annotationsJson || annotationsSummary) {
      const doc = buildAnnotationObjects(report);
      if (annotationsSummary) {
        const sAbs = resolve(annotationsSummary);
        await mkdir(dirname(sAbs), { recursive: true }).catch(() => {});
        await writeFile(sAbs, buildAnnotationsSummaryText(doc, { source: annotateFrom }));
        console.log(`Wrote ${relative(process.cwd(), sAbs)} (human-readable annotations report)`);
      }
      if (!annotationsJson) {
        if (report.failedFiles > 0 && failOnAny) process.exit(1);
        return;
      }
      const abs = resolve(annotationsJson);
      await mkdir(dirname(abs), { recursive: true }).catch(() => {});
      await writeFile(abs, JSON.stringify(doc, null, 2) + "\n");
      console.log(
        `Wrote ${relative(process.cwd(), abs)} (${doc.errorCount} error, ${doc.noticeCount} notice annotations)`,
      );
    }
    if (report.failedFiles > 0 && failOnAny) process.exit(1);
    return;
  }
  // `--csv` takes an optional path. If the value turned out to be an
  // existing directory it was really an input path, not an output file —
  // fall back to stdout and scan that directory instead.
  if (csv && csv !== "-") {
    const st = await stat(csv).catch(() => null);
    if (st?.isDirectory()) { paths.push(csv); csv = "-"; }
  }
  // Cycle bundles downloaded from summary.html are text files, not
  // failure-summary.json — keep them out of the normal input scan.
  const bundlePaths = paths.filter((p) => isBundlePath(p));
  const scanPaths = paths.filter((p) => !isBundlePath(p));
  const files = await resolveInputs(scanPaths.length || bundlePaths.length ? scanPaths : paths);

  // ------------------------------------------------------------------
  // --validate-only / --validate-many / --report-json: schema gate over
  // any number of failure-summary.json files and/or downloaded cycle
  // bundles (whose embedded failure-summary.json + cycle-events.json are
  // validated together). Prints a per-file pass/fail report with the
  // exact JSON path for every problem and exits non-zero on any error.
  // ------------------------------------------------------------------
  if (validateOnly) {
    if (files.length === 0 && bundlePaths.length === 0) {
      console.log("No failure-summary.json files found — nothing to validate.");
      if (reportJson) await writeValidationReport(reportJson, buildValidationReport([]));
      return;
    }
    const perFile = [];
    for (const f of files) {
      const results = await validateArtifactPair(f, { migrate, forceVersion: schemaVersion });
      perFile.push({ summary: relative(process.cwd(), f), results });
    }
    for (const b of bundlePaths) {
      const results = await validateBundle(b, { migrate, forceVersion: schemaVersion });
      perFile.push({ summary: relative(process.cwd(), b), results });
    }
    let report = buildValidationReport(perFile);
    if (sortPaths) report = sortValidationReport(report);
    printValidationReport(report, useGithub);
    if (reportJson) {
      const written = await writeValidationReport(reportJson, report);
      console.log(`\nValidation report → ${written}`);
    }
    if (report.failedFiles > 0) {
      console.error(`\nSchema validation failed for ${report.failedFiles} file(s).`);
      process.exit(1);
    }
    console.log(`\nAll artifacts valid (${report.totalSummaries} input(s), ${report.totalFiles} document(s)).`);
    return;
  }




  // ------------------------------------------------------------------
  // --csv: stable divergence rows for CI dashboards.
  // ------------------------------------------------------------------
  if (csv) {
    const records = [];
    let bad = 0;
    for (const f of files) {
      try {
        const { record } = await loadRecord(f, { cycle });
        records.push(record);
      } catch (e) {
        bad++;
        console.error(`Skipping ${relative(process.cwd(), f)}: ${e.message}`);
      }
    }
    const body = buildDivergencesCsv(records);
    if (csv === "-") process.stdout.write(body);
    else {
      await mkdir(dirname(resolve(csv)), { recursive: true }).catch(() => {});
      await writeFile(resolve(csv), body);
      console.log(`Wrote ${records.reduce((n, r) => n + (r.divergences?.length ?? 0), 0)} divergence row(s) → ${csv}`);
    }
    if (failOnAny && (records.length > 0 || bad > 0)) process.exit(1);
    return;
  }

  if (jsonMode) {
    const records = [];
    for (const f of files) {
      try {
        const { record } = await loadRecord(f, { cycle });
        if (bundleDir) record.cycleBundle = await writeCycleBundle(record, bundleDir, record.failingCycle);
        records.push(record);
      } catch (e) {
        records.push({ summaryPath: relative(process.cwd(), f), error: e.message, schemaErrors: e.errors ?? null });
      }
    }
    // JSON always goes first on stdout so `jq` consumers don't have to
    // strip trailing GitHub annotations.
    process.stdout.write(JSON.stringify({ count: records.length, records }, null, 2) + "\n");
    if (useGithub) {
      for (const r of records) if (!r.error) printSummaryAnnotationsOnly(r);
    }
    if (failOnAny && files.length > 0) process.exit(1);
    return;
  }

  if (files.length === 0) {
    console.log("No failure-summary.json files found.");
    return;
  }
  console.log(`Found ${files.length} failure summary file(s).`);
  let schemaFailures = 0;
  for (const f of files) {
    try {
      const { record } = await loadRecord(f, { cycle });
      if (bundleDir) {
        const bundle = await writeCycleBundle(record, bundleDir, record.failingCycle);
        if (bundle) console.log(`  cycle bundle → ${bundle}`);
      }
      printSummary(record, useGithub);
    } catch (e) {
      schemaFailures++;
      console.error(`Could not read ${f}: ${e.message}`);
      if (useGithub) console.log(`::error file=${relative(process.cwd(), f)},title=Malformed artifact::${e.message.split("\n")[0]}`);
    }
  }
  if (failOnAny && (files.length > 0 || schemaFailures > 0)) process.exit(1);
}

function printSummaryAnnotationsOnly(record) {
  const c = record.convergence;
  const d = record.deltas;
  const specFile = record.specFile || "";
  const title = record.testTitle || "test";
  if (c && d) {
    const sign = (n) => (n >= 0 ? `+${n}` : String(n));
    const metrics = d.divergences
      .map((m) => `${m.key} expected=${m.expected} actual=${m.actual} delta=${sign(m.delta)}`)
      .join(", ");
    const msg =
      `${title} — convergence failed (cycle=${record.failingCycle ?? "n/a"}): ` +
      `${metrics} [top=${d.worstMetric} ${sign(d.worstDelta)}]`;
    console.log(`::error file=${specFile},title=E2E convergence failure::${msg}`);
  } else {
    console.log(`::error file=${specFile},title=E2E failure::${title} (status=${record.status})`);
  }
}

// Only run main() when invoked as a CLI, so `import` from tests is
// side-effect free.
const isDirectRun = import.meta.url === `file://${process.argv[1]}`;
if (isDirectRun) {
  main().catch((e) => { console.error(e); process.exit(2); });
}
