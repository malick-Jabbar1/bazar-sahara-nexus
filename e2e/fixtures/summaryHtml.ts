/**
 * Pure rendering + schema helpers for the triage dashboard.
 *
 * Kept free of any `@playwright/test` import so unit tests (vitest) can
 * render `summary.html` fragments and snapshot the schema banner and
 * migrationTrace output without a browser runner.
 */
import { readConvergenceFailure } from "./runContext";

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Schema version emitted for `failure-summary.json` and
 * `cycle-events.json`. Bump when required fields change; the printer
 * (`scripts/print-failure-summary.mjs`) keeps validating older versions
 * with their original, looser requirements.
 */
export const ARTIFACT_SCHEMA_VERSION = 2;

export type SchemaProblem = { file: string; path: string; problem: string };

/**
 * Write-time schema check mirroring the printer's per-version rules.
 * Any problem found is surfaced in summary.html as a loud banner listing
 * the exact JSON paths, so a malformed artifact is obvious during triage
 * instead of showing up as blank fields.
 */
export function validateArtifactDoc(
  file: string,
  doc: Record<string, unknown>,
  required: Array<[string, "string" | "number" | "array" | "object"]>,
): SchemaProblem[] {
  const problems: SchemaProblem[] = [];
  for (const [key, type] of required) {
    const v = doc[key];
    if (v === undefined || v === null) {
      problems.push({ file, path: `${file}.${key}`, problem: `required ${type}, got ${v === undefined ? "undefined" : "null"}` });
      continue;
    }
    const actual = Array.isArray(v) ? "array" : typeof v;
    if (actual !== type || (type === "number" && !Number.isFinite(v))) {
      problems.push({ file, path: `${file}.${key}`, problem: `expected ${type}, got ${actual}` });
    }
  }
  return problems;
}

/**
 * Structured record of one legacy (v1 → v2) field migration. Mirrors the
 * `migrationTrace[]` entries emitted by
 * `scripts/print-failure-summary.mjs --report-json`, so summary.html and
 * the CI report explain a legacy artifact with identical wording.
 */
export type ArtifactTraceEntry = {
  path: string;
  field: string;
  action: "derived" | "defaulted" | "assumed" | "upgraded";
  value: unknown;
  sourceFields: string[];
  fromVersion: number | null;
  toVersion: number;
  reason: string;
};

/**
 * Compute the v1 → v2 migration trace for an artifact document. Pure and
 * read-only: it reports what the printer *would* assume/default/derive
 * when the document is validated, without mutating the artifact.
 */
export function buildArtifactMigrationTrace(
  kind: "failure-summary" | "cycle-events",
  doc: Record<string, unknown> | null | undefined,
): ArtifactTraceEntry[] {
  if (!doc || typeof doc !== "object") return [];
  const declaredRaw = (doc as Record<string, unknown>).schemaVersion;
  const declared =
    typeof declaredRaw === "number" && Number.isInteger(declaredRaw) && declaredRaw > 0
      ? declaredRaw
      : null;
  if (declared !== null && declared >= ARTIFACT_SCHEMA_VERSION) return [];
  const trace: ArtifactTraceEntry[] = [];
  const push = (
    field: string,
    action: ArtifactTraceEntry["action"],
    value: unknown,
    sourceFields: string[],
    reason: string,
  ) =>
    trace.push({
      path: `${kind}.${field}`,
      field,
      action,
      value,
      sourceFields,
      fromVersion: declared,
      toVersion: ARTIFACT_SCHEMA_VERSION,
      reason,
    });
  const str = (k: string) => {
    const v = (doc as Record<string, unknown>)[k];
    return typeof v === "string" && v ? v : null;
  };
  if (!str("testId")) {
    const sources = ["specFile", "testTitle"].filter((f) => str(f));
    const derived = sources.map((f) => str(f)).join(" › ");
    if (derived) push("testId", "derived", derived, sources, "derived from specFile/testTitle");
  }
  if (kind === "failure-summary") {
    if (!str("status")) {
      push("status", "assumed", "failed", [], "legacy summaries were only written on failure");
    }
    const attempt = (doc as Record<string, unknown>).attempt;
    if (typeof attempt !== "number" || !Number.isFinite(attempt)) {
      push("attempt", "defaulted", 0, [], "legacy artifacts did not record retry attempts");
    }
  } else if (!str("testTitle") && str("testId")) {
    push("testTitle", "derived", str("testId")!.split(" › ").pop(), ["testId"], "derived from testId");
  }
  if (trace.length === 0 && declared !== null) return [];
  push(
    "schemaVersion",
    "upgraded",
    ARTIFACT_SCHEMA_VERSION,
    declared === null ? [] : ["schemaVersion"],
    declared === null
      ? "undeclared schemaVersion treated as legacy v1"
      : `upgraded from v${declared}`,
  );
  return trace;
}

/** Schema problems for the two JSON artifacts, in printer path format. */
export function collectSchemaProblems(
  jsonSummary: Record<string, unknown>,
  cycleJson: Record<string, unknown>,
): SchemaProblem[] {
  return [
    ...validateArtifactDoc("failure-summary.json", jsonSummary, [
      ["schemaVersion", "number"],
      ["runCorrelationId", "string"],
      ["specFile", "string"],
      ["testTitle", "string"],
      ["testId", "string"],
      ["status", "string"],
      ["attempt", "number"],
    ]),
    ...validateArtifactDoc("cycle-events.json", cycleJson, [
      ["schemaVersion", "number"],
      ["runCorrelationId", "string"],
      ["testId", "string"],
      ["testTitle", "string"],
      ["cycles", "array"],
    ]),
  ];
}

/**
 * Structured validation payload embedded into summary.html.
 *
 * Deliberately identical in shape to what
 * `scripts/print-failure-summary.mjs --report-json` writes, so the page and
 * CI speak the same document: same `reportVersion`, same per-file
 * `status` / `schemaVersion` / `missingPaths` / `invalidPaths` / `errors[]`
 * / `migrationTrace[]`. A reviewer can copy it out of the page and diff it
 * against the CI artifact byte-for-byte (modulo `generatedAt`).
 */
export type EmbeddedValidationReport = {
  reportVersion: number;
  generatedAt: string;
  source: "summary.html";
  schemaVersion: number;
  totalFiles: number;
  passedFiles: number;
  failedFiles: number;
  migratedFiles: number;
  ok: boolean;
  files: Array<{
    file: string;
    kind: "failure-summary" | "cycle-events";
    status: "pass" | "fail";
    schemaVersion: number;
    declaredSchemaVersion: number | null;
    migrated: boolean;
    migrationTrace: ArtifactTraceEntry[];
    missingPaths: string[];
    invalidPaths: string[];
    errors: Array<{ path: string; message: string; missing: boolean }>;
  }>;
};

export function buildEmbeddedValidationReport(
  jsonSummary: Record<string, unknown>,
  cycleJson: Record<string, unknown>,
  generatedAt = new Date().toISOString(),
): EmbeddedValidationReport {
  const problems = collectSchemaProblems(jsonSummary, cycleJson);
  const declaredOf = (doc: Record<string, unknown>) => {
    const v = doc?.schemaVersion;
    return typeof v === "number" && Number.isInteger(v) && v > 0 ? v : null;
  };
  const files = ([
    ["failure-summary.json", "failure-summary", jsonSummary],
    ["cycle-events.json", "cycle-events", cycleJson],
  ] as const).map(([file, kind, doc]) => {
    const mine = problems.filter((p) => p.file === file);
    const errors = mine.map((p) => ({
      path: p.path,
      message: p.problem,
      missing: /^required /.test(p.problem),
    }));
    const trace = buildArtifactMigrationTrace(kind, doc);
    return {
      file,
      kind,
      status: (errors.length ? "fail" : "pass") as "pass" | "fail",
      schemaVersion: ARTIFACT_SCHEMA_VERSION,
      declaredSchemaVersion: declaredOf(doc),
      migrated: trace.length > 0,
      migrationTrace: trace,
      missingPaths: errors.filter((e) => e.missing).map((e) => e.path),
      invalidPaths: errors.filter((e) => !e.missing).map((e) => e.path),
      errors,
    };
  });
  const failed = files.filter((f) => f.status === "fail");
  return {
    reportVersion: 1,
    generatedAt,
    source: "summary.html",
    schemaVersion: ARTIFACT_SCHEMA_VERSION,
    totalFiles: files.length,
    passedFiles: files.length - failed.length,
    failedFiles: failed.length,
    migratedFiles: files.filter((f) => f.migrated).length,
    ok: failed.length === 0,
    files,
  };
}

export type SummaryHtmlOptions = {
  title: string;
  runId: string;
  status: string;
  attempt: number;
  durationMs: number;
  verbose: boolean;
  convergence: ReturnType<typeof readConvergenceFailure> | null;
  jsonSummary: Record<string, unknown>;
  cycleJson: Record<string, unknown>;
  cycles: { cycle: number | "none"; kinds: Record<string, number>; events: string[] }[];
  artifactRowsHtml?: string;
  screenshotsHtml?: string;
  /**
   * Override the embedded `--report-json` payload. Defaults to a report
   * computed from the two documents being written, so summary.html always
   * carries a machine-readable validation result.
   */
  validationReport?: EmbeddedValidationReport | null;
  /** Fixed timestamp for the embedded report (tests/snapshots). */
  generatedAt?: string;
};

/**
 * Render the single-file triage dashboard. Exported so specs can render
 * it against fixture documents and exercise the cycle-bundle download
 * without running a whole failing suite.
 */
export function renderSummaryHtml(opts: SummaryHtmlOptions): string {
  const {
    title,
    runId,
    status,
    attempt,
    durationMs,
    verbose,
    convergence,
    jsonSummary,
    cycleJson,
    cycles,
    artifactRowsHtml = "",
    screenshotsHtml = "",
    validationReport,
    generatedAt,
  } = opts;

  // Machine-readable validation result, embedded verbatim (same shape as
  // `print-failure-summary.mjs --report-json`) so the page shows both the
  // human migrationTrace explanation and the exact document CI consumes.
  const report =
    validationReport ?? buildEmbeddedValidationReport(jsonSummary, cycleJson, generatedAt);

  // ------------------------------------------------------------------
  // Validate what we just wrote and render a banner when anything is
  // missing or the wrong type. Paths are reported exactly as the printer
  // reports them (`failure-summary.json.testId: …`).
  // ------------------------------------------------------------------
  const schemaProblems = collectSchemaProblems(jsonSummary, cycleJson);
  const traceEntries: ArtifactTraceEntry[] = [
    ...buildArtifactMigrationTrace("failure-summary", jsonSummary),
    ...buildArtifactMigrationTrace("cycle-events", cycleJson),
  ];
  const traceByPath = new Map(traceEntries.map((t) => [t.path, t]));
  const explainTrace = (t: ArtifactTraceEntry) =>
    `<span class="trace trace-${escapeHtml(t.action)}" data-trace-path="${escapeHtml(t.path)}" data-trace-action="${escapeHtml(t.action)}">` +
    `<strong>${escapeHtml(t.action)}</strong> → <code>${escapeHtml(JSON.stringify(t.value))}</code>` +
    (t.sourceFields.length ? ` from <code>${escapeHtml(t.sourceFields.join(", "))}</code>` : " (no source field)") +
    ` <span class="muted">v${t.fromVersion ?? 1} → v${t.toVersion} · ${escapeHtml(t.reason)}</span></span>`;

  // Each invalid path links straight to the uploaded artifact it lives
  // in, so triage is one click from the banner. The cycle bundle is
  // offered alongside cycle-events.json problems.
  const artifactHrefFor = (problemPath: string) => {
    const file = problemPath.split(".json")[0] + ".json";
    return `./${file}`;
  };
  const schemaBannerHtml = schemaProblems.length
    ? `<div class="schema-banner" role="alert">
    <strong>⚠ Schema validation failed</strong> — ${schemaProblems.length} problem${schemaProblems.length === 1 ? "" : "s"} in the JSON artifacts (schema v${ARTIFACT_SCHEMA_VERSION}). Downstream tooling (<code>scripts/print-failure-summary.mjs</code>) will reject these files.
    <ul>${schemaProblems
      .map((p) => {
        const file = p.path.split(".json")[0] + ".json";
        const extra =
          file === "cycle-events.json"
            ? ` · <a href="#cycle-inspector">cycle bundle</a>`
            : "";
        const t = traceByPath.get(p.path.replace(".json.", "."));
        const traceHtml = t
          ? `<div class="trace-line">↳ v1 → v2 migration: ${explainTrace(t)}</div>`
          : "";
        return `<li><a href="${escapeHtml(artifactHrefFor(p.path))}"><code>${escapeHtml(p.path)}</code></a> — ${escapeHtml(p.problem)} <span class="muted">(open <code>${escapeHtml(file)}</code>${extra})</span>${traceHtml}</li>`;
      })
      .join("")}</ul>
  </div>`
    : "";

  // Full migration trace — also shown when every path validates, so a
  // legacy artifact still explains what the printer assumed for it.
  const migrationHtml = traceEntries.length
    ? `<h2 id="migration-trace">Legacy migration (v1 → v${ARTIFACT_SCHEMA_VERSION})</h2>
  <ul class="trace-list">${traceEntries
    .map((t) => `<li><code>${escapeHtml(t.path)}</code> — ${explainTrace(t)}</li>`)
    .join("")}</ul>`
    : "";

  // Machine-readable panel: the embedded report verbatim + a per-path table
  // that pairs each failing path with its migrationTrace explanation.
  const reportJsonText = JSON.stringify(report, null, 2);
  const reportRows = report.files
    .flatMap((f) =>
      f.errors.map((e) => {
        const t = f.migrationTrace.find((x) => x.path === e.path.replace(".json.", "."));
        return `<tr>
      <td><a href="./${escapeHtml(f.file)}"><code>${escapeHtml(e.path)}</code></a></td>
      <td>${e.missing ? "missing" : "invalid"}</td>
      <td>${escapeHtml(e.message)}</td>
      <td>${t ? explainTrace(t) : '<span class="muted">no migration applies</span>'}</td>
    </tr>`;
      }),
    )
    .join("");
  const validationHtml = `<h2 id="validation-report">Machine-readable validation result</h2>
  <p class="muted">Identical in shape to <code>print-failure-summary.mjs --report-json</code> (reportVersion ${report.reportVersion}) —
    ${report.passedFiles} passed, ${report.failedFiles} failed, ${report.migratedFiles} migrated, schema v${report.schemaVersion}.</p>
  ${
    reportRows
      ? `<table id="validation-paths"><thead><tr><th>path</th><th>kind</th><th>problem</th><th>v1 → v2 migration</th></tr></thead><tbody>${reportRows}</tbody></table>`
      : `<p><em>No schema problems — every path validated at v${report.schemaVersion}.</em></p>`
  }
  <details id="validation-report-details"><summary>validation-report.json (embedded, click to expand)</summary>
    <pre class="events" id="validation-report-json">${escapeHtml(reportJsonText)}</pre>
    <button id="validation-report-download">Download validation-report.json</button>
    <button id="validation-report-copy">Copy JSON</button>
  </details>`;



  const convergenceHtml = convergence
    ? `<h2>Convergence failure</h2>
  <table><tbody>
    <tr><td>message</td><td>${escapeHtml(convergence.message || "—")}</td></tr>
    <tr><td>cycle</td><td>${convergence.cycle ?? "—"}</td></tr>
    <tr><td>expected rows</td><td>${convergence.expectedRows}</td></tr>
    <tr><td>actual rows</td><td>${convergence.actualRows}</td></tr>
    <tr><td>expected header total</td><td>${convergence.expectedHeaderTotal}</td></tr>
    <tr><td>actual header total</td><td>${convergence.actualHeaderTotal}</td></tr>
    <tr><td>at</td><td>${escapeHtml(convergence.timestamp)}</td></tr>
  </tbody></table>`
    : "";

  // Cycle picker: filters the events list + surfaces per-cycle event
  // counts (WS-OPEN/WS-CLOSE/REST-REQ/…). Downloading the filter result
  // uses a Blob so the reviewer can hand a single-cycle event log to
  // support without repackaging the whole timeline.
  const cycleOptions = cycles
    .map((c) => {
      const label =
        c.cycle === "none"
          ? "— (untagged)"
          : `Cycle ${c.cycle}${convergence?.cycle === c.cycle ? " ← failing" : ""}`;
      return `<option value="${escapeHtml(String(c.cycle))}">${escapeHtml(label)} (${c.events.length})</option>`;
    })
    .join("");
  const cyclePayload = JSON.stringify(cycles).replace(/</g, "\\u003c");

  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Failure: ${escapeHtml(title)}</title>
<style>
  body { font: 14px/1.5 -apple-system, system-ui, sans-serif; margin: 24px; color: #0f172a; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .meta { color: #475569; margin-bottom: 20px; }
  table { border-collapse: collapse; margin-bottom: 24px; }
  td, th { border: 1px solid #e2e8f0; padding: 6px 12px; text-align: left; }
  a { color: #2563eb; }
  figure { margin: 0 0 16px; }
  figcaption { font-family: ui-monospace, monospace; font-size: 12px; color: #475569; margin-bottom: 4px; }
  img { max-width: 100%; border: 1px solid #e2e8f0; }
  .tag { display: inline-block; padding: 2px 6px; background: #f1f5f9; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 12px; margin-right: 4px; }
  .cycle-panel { border: 1px solid #e2e8f0; padding: 12px 16px; border-radius: 6px; margin-bottom: 24px; }
  .cycle-panel select, .cycle-panel button { font: inherit; padding: 4px 8px; }
  .kind-pill { display: inline-block; padding: 2px 6px; background: #eef2ff; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 12px; margin: 2px 4px 2px 0; }
  .muted { color: #64748b; font-size: 12px; }
  .schema-banner a { color: #7f1d1d; }
  .schema-banner { border: 1px solid #fecaca; background: #fef2f2; color: #7f1d1d; padding: 12px 16px; border-radius: 6px; margin-bottom: 20px; }
  .schema-banner ul { margin: 8px 0 0; padding-left: 20px; }
  .schema-banner code { font-family: ui-monospace, monospace; font-size: 12px; background: #fff1f2; padding: 1px 4px; border-radius: 3px; }
  .trace-line { margin-top: 2px; font-size: 12px; }
  .trace-list { padding-left: 20px; margin: 0 0 24px; }
  .trace strong { text-transform: uppercase; font-size: 11px; letter-spacing: .04em; }
  .trace-assumed strong { color: #b45309; }
  .trace-defaulted strong { color: #4338ca; }
  .trace-derived strong { color: #047857; }
  .trace-upgraded strong { color: #0369a1; }
  pre.events { max-height: 360px; overflow: auto; background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; font-size: 12px; }
</style></head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${schemaBannerHtml}
  <div class="meta">
    <span class="tag">run: ${escapeHtml(runId)}</span>
    <span class="tag">status: ${escapeHtml(status)}</span>
    <span class="tag">attempt: ${attempt}</span>
    <span class="tag">duration: ${durationMs}ms</span>
    <span class="tag">verbose: ${verbose ? "on" : "off"}</span>
    <span class="tag">schema: v${ARTIFACT_SCHEMA_VERSION}</span>
    ${convergence?.cycle != null ? `<span class="tag">cycle: ${convergence.cycle}</span>` : ""}
  </div>
  ${migrationHtml}
  ${validationHtml}
  ${convergenceHtml}
  <h2 id="cycle-inspector">Cycle inspector</h2>
  <div class="cycle-panel">
    <label>Filter by cycle:
      <select id="cycle-select">
        <option value="__all__">All cycles</option>
        ${cycleOptions}
      </select>
    </label>
    <button id="cycle-download">Download filtered events</button>
    <button id="cycle-bundle" title="Bundle console/WS/REST logs + timeline slice + network.har into one text file">Download cycle bundle</button>
    <a id="cycle-console-link" href="console.log">console.log</a> ·
    <a id="cycle-ws-link" href="websocket.log">websocket.log</a> ·
    <a id="cycle-timeline-link" href="timeline.txt">timeline.txt</a>
    <div id="cycle-kinds" style="margin-top:8px;"></div>
    <pre class="events" id="cycle-events">Select a cycle to view its events.</pre>
  </div>
  <script>
    const CYCLES = ${cyclePayload};
    const sel = document.getElementById('cycle-select');
    const box = document.getElementById('cycle-events');
    const kindsEl = document.getElementById('cycle-kinds');
    const dl = document.getElementById('cycle-download');
    const consoleA = document.getElementById('cycle-console-link');
    const wsA = document.getElementById('cycle-ws-link');
    const tlA = document.getElementById('cycle-timeline-link');
    function currentEvents() {
      const v = sel.value;
      if (v === '__all__') return CYCLES.flatMap(c => c.events);
      const c = CYCLES.find(c => String(c.cycle) === v);
      return c ? c.events : [];
    }
    function render() {
      const events = currentEvents();
      box.textContent = events.length ? events.join('\\n') : '(no events for this cycle)';
      const c = CYCLES.find(c => String(c.cycle) === sel.value);
      kindsEl.innerHTML = c
        ? Object.entries(c.kinds).map(([k,n]) => '<span class="kind-pill">'+k+': '+n+'</span>').join('')
        : '';
      // Deep-link into console/ws/timeline text files using the CYCLE tag —
      // most browsers won't scroll to a text fragment, but the value gives
      // a copy/paste search term for the reviewer.
      const suffix = sel.value === '__all__' ? '' : '#CYCLE=' + sel.value;
      consoleA.href = 'console.log' + suffix;
      wsA.href = 'websocket.log' + suffix;
      tlA.href = 'timeline.txt' + suffix;
    }
    sel.addEventListener('change', render);
    dl.addEventListener('click', () => {
      const events = currentEvents();
      const blob = new Blob([events.join('\\n')], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cycle-' + sel.value + '-events.txt';
      a.click();
    });
    // Per-cycle "download filtered artifacts" bundle: pulls timeline.txt
    // and network.har via fetch() (works when summary.html is served over
    // http, e.g. \`npx serve test-results\`), filters both by the selected
    // CYCLE tag, and concatenates them with clear section headers into a
    // single text file. When fetch fails (file:// origin), the bundle
    // still contains the in-memory event slice grouped by kind.
    const bundleBtn = document.getElementById('cycle-bundle');
    const EMBEDDED_FAILURE_SUMMARY = ${JSON.stringify(jsonSummary)};
    const EMBEDDED_CYCLE_EVENTS = ${JSON.stringify(cycleJson)};
    // Same document CI writes with --report-json, embedded so the page can
    // hand it back out (and ship it inside the cycle bundle).
    const EMBEDDED_VALIDATION_REPORT = ${JSON.stringify(report).replace(/</g, "\\u003c")};
    window.EMBEDDED_VALIDATION_REPORT = EMBEDDED_VALIDATION_REPORT;
    const reportDl = document.getElementById('validation-report-download');
    if (reportDl) reportDl.addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(EMBEDDED_VALIDATION_REPORT, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'validation-report.json';
      a.click();
    });
    const reportCopy = document.getElementById('validation-report-copy');
    if (reportCopy) reportCopy.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(JSON.stringify(EMBEDDED_VALIDATION_REPORT, null, 2)); reportCopy.textContent = 'Copied'; }
      catch { reportCopy.textContent = 'Copy failed — select the JSON above'; }
    });

    async function safeFetchText(url) {
      try { const r = await fetch(url); if (!r.ok) return null; return await r.text(); }
      catch { return null; }
    }
    function filterByCycle(text, cycle) {
      if (!text) return '';
      if (cycle === '__all__') return text;
      const needle = 'CYCLE=' + cycle;
      return text.split('\\n').filter(l => l.includes(needle)).join('\\n');
    }
    bundleBtn.addEventListener('click', async () => {
      bundleBtn.disabled = true;
      const cycle = sel.value;
      const events = currentEvents();
      const grouped = { CONSOLE: [], WS: [], REST: [], OTHER: [] };
      for (const e of events) {
        if (/\\bREST-/.test(e)) grouped.REST.push(e);
        else if (/\\bWS-/.test(e)) grouped.WS.push(e);
        else if (/\\bCONSOLE\\./.test(e)) grouped.CONSOLE.push(e);
        else grouped.OTHER.push(e);
      }
      const [timeline, har] = await Promise.all([
        safeFetchText('timeline.txt'),
        safeFetchText('network.har'),
      ]);
      const sect = (title, body) =>
        '\\n===== ' + title + ' =====\\n' + (body || '(unavailable — open summary.html over http to include)') + '\\n';
      // The two JSON artifacts are inlined (not fetched) so a bundle
      // downloaded from a file:// page can still be schema-validated with
      // \`print-failure-summary.mjs --validate-many <bundle>.txt\`.
      const parts = [
        'Cycle bundle for cycle=' + cycle,
        'Generated at ' + new Date().toISOString(),
        sect('CONSOLE (' + grouped.CONSOLE.length + ')', grouped.CONSOLE.join('\\n')),
        sect('WEBSOCKET (' + grouped.WS.length + ')', grouped.WS.join('\\n')),
        sect('REST (' + grouped.REST.length + ')', grouped.REST.join('\\n')),
        sect('OTHER (' + grouped.OTHER.length + ')', grouped.OTHER.join('\\n')),
        sect('failure-summary.json (raw JSON)', JSON.stringify(EMBEDDED_FAILURE_SUMMARY, null, 2)),
        sect('cycle-events.json (raw JSON)', JSON.stringify(EMBEDDED_CYCLE_EVENTS, null, 2)),
        sect('validation-report.json (raw JSON)', JSON.stringify(EMBEDDED_VALIDATION_REPORT, null, 2)),
        sect('timeline.txt (cycle-filtered)', filterByCycle(timeline, cycle)),
        sect('network.har (raw JSON)', har),
      ];

      const blob = new Blob([parts.join('\\n')], { type: 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'cycle-' + cycle + '-bundle.txt';
      a.click();
      bundleBtn.disabled = false;
    });
    // Auto-select the failing cycle if we know it.
    const failing = ${convergence?.cycle ?? "null"};
    if (failing != null) { sel.value = String(failing); }
    render();
  </script>
  <h2>Artifacts</h2>
  ${artifactRowsHtml ? `<table><thead><tr><th>File</th><th>Purpose</th></tr></thead><tbody>${artifactRowsHtml}</tbody></table>` : "<p><em>No artifacts written.</em></p>"}
  ${screenshotsHtml ? `<h2>Screenshots</h2>${screenshotsHtml}` : ""}
</body></html>`;
}




