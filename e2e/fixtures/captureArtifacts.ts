import { test as base, expect, Page, BrowserContext, TestInfo } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { basename, dirname, join, relative } from "node:path";
import { cycleTag, readConvergenceFailure, RUN_CORRELATION_ID } from "./runContext";

/**
 * Drop-in test fixture that captures extra failure artifacts useful for
 * realtime/visual specs:
 *  - HAR (network log) per test, kept on failure
 *  - Console messages (with timestamps) — including page errors
 *  - WebSocket open/close/frame events via `page.on('websocket', ...)`
 *  - A plain-text `timeline.txt` merging console + WS + (optional) REST
 *    events in chronological order — the single artifact to open first
 *    when a realtime/POS test fails.
 *  - `summary.html` — a single-file triage dashboard with links to the
 *    HAR, console log, websocket log, timeline, trace, and any
 *    screenshots captured for the failing attempt.
 *
 * Verbose payload logging (REST bodies + full WS frames) is off by
 * default and can be enabled with any of:
 *   - `E2E_VERBOSE_LOGS=1` — everything, everywhere
 *   - `E2E_VERBOSE_LOGS_SPECS=<regex>` — only when the test file path or
 *     the test title matches. Example:
 *       E2E_VERBOSE_LOGS_SPECS='pos-chaos|@verbose'
 *     enables verbose logging for `pos-chaos-*` specs and for any test
 *     whose title contains the `@verbose` tag, leaving the rest of the
 *     suite noise-free.
 *
 * Specs opt-in by importing `test` from this file instead of @playwright/test.
 *
 *   import { test, expect } from "./fixtures/captureArtifacts";
 */

const GLOBAL_VERBOSE =
  process.env.E2E_VERBOSE_LOGS === "1" || process.env.E2E_VERBOSE_LOGS === "true";
const VERBOSE_SPEC_PATTERN = (() => {
  const raw = process.env.E2E_VERBOSE_LOGS_SPECS?.trim();
  if (!raw) return null;
  try {
    return new RegExp(raw, "i");
  } catch {
    // eslint-disable-next-line no-console
    console.warn(`[captureArtifacts] Invalid E2E_VERBOSE_LOGS_SPECS regex: ${raw}`);
    return null;
  }
})();
const REST_BODY_LIMIT = 2000;

function isVerboseFor(testInfo: TestInfo): boolean {
  if (GLOBAL_VERBOSE) return true;
  if (!VERBOSE_SPEC_PATTERN) return false;
  const haystack = [
    testInfo.file,
    basename(testInfo.file),
    testInfo.titlePath.join(" › "),
  ].join(" | ");
  return VERBOSE_SPEC_PATTERN.test(haystack);
}

type Fixtures = {
  consoleLog: string[];
  wsLog: string[];
  timelineLog: string[];
};

function nowIso() {
  return new Date().toISOString();
}

async function safeWrite(path: string, body: string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body, "utf8");
}

function truncate(s: string, n: number) {
  return s.length > n ? `${s.slice(0, n)}…[+${s.length - n}]` : s;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Write a single-file HTML triage dashboard listing every artifact that
 * exists next to the failing test's output directory. Linked paths are
 * relative so the report works whether opened locally or from a
 * downloaded CI artifact bundle.
 */
/**
 * Parse the merged timeline into events grouped by their `CYCLE=N` tag.
 * Lines with no CYCLE tag land under the sentinel key `"none"`. This
 * powers both `cycle-events.json` (machine-parseable per-cycle event
 * bundle for CI) and the summary.html cycle selector.
 */
function groupTimelineByCycle(lines: string[]): {
  cycles: { cycle: number | "none"; kinds: Record<string, number>; events: string[] }[];
} {
  const byCycle = new Map<number | "none", string[]>();
  for (const line of lines) {
    const m = line.match(/ CYCLE=(\d+) /);
    const key: number | "none" = m ? Number(m[1]) : "none";
    if (!byCycle.has(key)) byCycle.set(key, []);
    byCycle.get(key)!.push(line);
  }
  const keys = [...byCycle.keys()].sort((a, b) => {
    if (a === "none") return -1;
    if (b === "none") return 1;
    return (a as number) - (b as number);
  });
  return {
    cycles: keys.map((cycle) => {
      const events = byCycle.get(cycle)!;
      const kinds: Record<string, number> = {};
      for (const e of events) {
        // Kind = first token after the `[ts] CYCLE=N ` prefix.
        const km = e.match(/\]\s*(?:CYCLE=\d+\s+)?([A-Z][A-Z0-9.\-]+)/);
        const kind = km ? km[1] : "OTHER";
        kinds[kind] = (kinds[kind] ?? 0) + 1;
      }
      return { cycle, kinds, events };
    }),
  };
}

async function writeFailureSummary(testInfo: TestInfo, verbose: boolean, timelineLines: string[]) {
  const out = testInfo.outputDir;
  const candidates = [
    { file: "timeline.txt", label: "Merged timeline (open first)" },
    { file: "network.har", label: "Network HAR" },
    { file: "console.log", label: "Browser console + page errors" },
    { file: "websocket.log", label: "WebSocket open/close/frame log" },
    { file: "trace.zip", label: "Playwright trace (drop into trace.playwright.dev)" },
    { file: "converge-failure.png", label: "Convergence-failure full-page screenshot" },
    { file: "converge-failure-desktop.png", label: "Convergence failure — desktop viewport" },
    { file: "converge-failure-tablet.png", label: "Convergence failure — tablet viewport" },
    { file: "converge-failure-mobile.png", label: "Convergence failure — mobile viewport" },
    { file: "video.webm", label: "Video recording" },
    { file: "failure-summary.json", label: "Machine-readable failure summary" },
    { file: "cycle-events.json", label: "Timeline events grouped by chaos/convergence cycle" },
  ];
  const { readdir } = await import("node:fs/promises");
  let entries: string[] = [];
  try {
    entries = await readdir(out);
  } catch {
    entries = [];
  }
  const rows = candidates
    .filter((c) => entries.includes(c.file))
    .map(
      (c) =>
        `<tr><td><a href="${escapeHtml(c.file)}">${escapeHtml(c.file)}</a></td><td>${escapeHtml(c.label)}</td></tr>`,
    )
    .join("\n");
  const screenshots = entries
    .filter((f) => f.endsWith(".png"))
    .map(
      (f) =>
        `<figure><figcaption>${escapeHtml(f)}</figcaption><img src="${escapeHtml(f)}" loading="lazy" /></figure>`,
    )
    .join("\n");
  const title = testInfo.titlePath.join(" › ");
  const convergence = readConvergenceFailure(testInfo.testId);

  // ------------------------------------------------------------------
  // Machine-readable failure summary. CI can parse this to route
  // notifications, correlate retries via runCorrelationId, or dashboard
  // convergence metrics over time.
  // ------------------------------------------------------------------
  const jsonSummary = {
    runCorrelationId: RUN_CORRELATION_ID,
    specFile: relative(process.cwd(), testInfo.file),
    testTitle: title,
    testId: testInfo.testId,
    project: testInfo.project.name,
    attempt: testInfo.retry,
    status: testInfo.status ?? "unknown",
    durationMs: testInfo.duration,
    verbose,
    artifacts: {
      trace: entries.includes("trace.zip") ? "trace.zip" : null,
      har: entries.includes("network.har") ? "network.har" : null,
      timeline: entries.includes("timeline.txt") ? "timeline.txt" : null,
      console: entries.includes("console.log") ? "console.log" : null,
      websocket: entries.includes("websocket.log") ? "websocket.log" : null,
      cycleEvents: "cycle-events.json",
      summaryHtml: "summary.html",
      screenshots: entries.filter((f) => f.endsWith(".png")),
    },
    convergence: convergence ?? null,
  };
  const jsonPath = join(out, "failure-summary.json");
  await safeWrite(jsonPath, JSON.stringify(jsonSummary, null, 2));
  await testInfo.attach("failure-summary.json", {
    path: jsonPath,
    contentType: "application/json",
  });

  // ------------------------------------------------------------------
  // Cycle-events JSON — every WS / REST / console line grouped by its
  // CYCLE=N tag. CI (and the summary.html cycle selector) can pinpoint
  // the exact failing cycle without parsing timeline.txt line by line.
  // ------------------------------------------------------------------
  const grouped = groupTimelineByCycle(timelineLines);
  const cycleJson = {
    runCorrelationId: RUN_CORRELATION_ID,
    testId: testInfo.testId,
    testTitle: title,
    convergenceCycle: convergence?.cycle ?? null,
    cycles: grouped.cycles.map((c) => ({
      cycle: c.cycle,
      eventCount: c.events.length,
      kinds: c.kinds,
      events: c.events,
    })),
  };
  const cyclePath = join(out, "cycle-events.json");
  await safeWrite(cyclePath, JSON.stringify(cycleJson, null, 2));
  await testInfo.attach("cycle-events.json", {
    path: cyclePath,
    contentType: "application/json",
  });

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
  const cycleOptions = grouped.cycles
    .map((c) => {
      const label =
        c.cycle === "none"
          ? "— (untagged)"
          : `Cycle ${c.cycle}${convergence?.cycle === c.cycle ? " ← failing" : ""}`;
      return `<option value="${escapeHtml(String(c.cycle))}">${escapeHtml(label)} (${c.events.length})</option>`;
    })
    .join("");
  const cyclePayload = JSON.stringify(grouped.cycles).replace(/</g, "\\u003c");

  const html = `<!doctype html>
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
  pre.events { max-height: 360px; overflow: auto; background: #0f172a; color: #e2e8f0; padding: 12px; border-radius: 6px; font-size: 12px; }
</style></head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <div class="meta">
    <span class="tag">run: ${escapeHtml(RUN_CORRELATION_ID)}</span>
    <span class="tag">status: ${escapeHtml(testInfo.status ?? "unknown")}</span>
    <span class="tag">attempt: ${testInfo.retry}</span>
    <span class="tag">duration: ${testInfo.duration}ms</span>
    <span class="tag">verbose: ${verbose ? "on" : "off"}</span>
    ${convergence?.cycle != null ? `<span class="tag">cycle: ${convergence.cycle}</span>` : ""}
  </div>
  ${convergenceHtml}
  <h2>Cycle inspector</h2>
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
      const parts = [
        'Cycle bundle for cycle=' + cycle,
        'Generated at ' + new Date().toISOString(),
        sect('CONSOLE (' + grouped.CONSOLE.length + ')', grouped.CONSOLE.join('\\n')),
        sect('WEBSOCKET (' + grouped.WS.length + ')', grouped.WS.join('\\n')),
        sect('REST (' + grouped.REST.length + ')', grouped.REST.join('\\n')),
        sect('OTHER (' + grouped.OTHER.length + ')', grouped.OTHER.join('\\n')),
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
  ${rows ? `<table><thead><tr><th>File</th><th>Purpose</th></tr></thead><tbody>${rows}</tbody></table>` : "<p><em>No artifacts written.</em></p>"}
  ${screenshots ? `<h2>Screenshots</h2>${screenshots}` : ""}
</body></html>`;
  const p = join(out, "summary.html");
  await safeWrite(p, html);
  const attachSuffix = `${RUN_CORRELATION_ID}__attempt-${testInfo.retry}`;
  await testInfo.attach(`summary__${attachSuffix}.html`, { path: p, contentType: "text/html" });
}



export const test = base.extend<Fixtures>({
  context: async ({ context }, use, testInfo) => {
    const harPath = join(testInfo.outputDir, "network.har");
    await mkdir(dirname(harPath), { recursive: true });
    await (context as BrowserContext).routeFromHAR(harPath, {
      url: "**/*",
      update: true,
      updateMode: "full",
      updateContent: "embed",
    }).catch(() => {/* older Playwright: silently skip */});
    await use(context);
    const attachSuffix = `${RUN_CORRELATION_ID}__attempt-${testInfo.retry}`;
    try {
      if (testInfo.status === "passed") {
        await import("node:fs/promises").then((fs) => fs.rm(harPath).catch(() => {}));
      } else {
        await testInfo.attach(`network__${attachSuffix}.har`, {
          path: harPath,
          contentType: "application/json",
        });
      }
    } catch { /* noop */ }
  },

  timelineLog: async ({ page }, use, testInfo) => {
    const verbose = isVerboseFor(testInfo);
    const lines: string[] = [];
    lines.push(`[${nowIso()}]${cycleTag()} TEST-START ${testInfo.titlePath.join(" › ")} runId=${RUN_CORRELATION_ID} verbose=${verbose}`);
    await use(lines);
    lines.push(`[${nowIso()}]${cycleTag()} TEST-END status=${testInfo.status}`);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "timeline.txt");
      await safeWrite(p, lines.join("\n"));
      const attachSuffix = `${RUN_CORRELATION_ID}__attempt-${testInfo.retry}`;
      await testInfo.attach(`timeline__${attachSuffix}.txt`, { path: p, contentType: "text/plain" });
      await writeFailureSummary(testInfo, verbose, lines).catch(() => {/* noop */});
    }
  },

  consoleLog: async ({ page, timelineLog }, use, testInfo) => {
    const verbose = isVerboseFor(testInfo);
    const lines: string[] = [];
    page.on("console", (msg) => {
      const line = `[${nowIso()}]${cycleTag()} CONSOLE.${msg.type().toUpperCase()} ${msg.text()}`;
      lines.push(line);
      timelineLog.push(line);
    });
    page.on("pageerror", (err) => {
      const line = `[${nowIso()}]${cycleTag()} PAGEERROR ${err.message}`;
      lines.push(line);
      timelineLog.push(line);
    });
    if (verbose) {
      page.on("request", (req) => {
        const url = req.url();
        if (!/\/rest\/v1\/|\/auth\/v1\/|\/realtime\/v1\//.test(url)) return;
        let body = "";
        try { body = req.postData() ?? ""; } catch { /* noop */ }
        const line = `[${nowIso()}]${cycleTag()} REST-REQ ${req.method()} ${url} ${truncate(body, REST_BODY_LIMIT)}`;
        lines.push(line);
        timelineLog.push(line);
      });
      page.on("response", async (res) => {
        const url = res.url();
        if (!/\/rest\/v1\/|\/auth\/v1\//.test(url)) return;
        let body = "";
        try { body = truncate(await res.text(), REST_BODY_LIMIT); } catch { /* noop */ }
        const line = `[${nowIso()}]${cycleTag()} REST-RES ${res.status()} ${url} ${body}`;
        lines.push(line);
        timelineLog.push(line);
      });
    }
    await use(lines);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "console.log");
      await safeWrite(p, lines.join("\n"));
      const attachSuffix = `${RUN_CORRELATION_ID}__attempt-${testInfo.retry}`;
      await testInfo.attach(`console__${attachSuffix}.log`, { path: p, contentType: "text/plain" });
    }
  },

  wsLog: async ({ page, timelineLog }, use, testInfo) => {
    const verbose = isVerboseFor(testInfo);
    const WS_FRAME_LIMIT = verbose ? 2000 : 200;
    const lines: string[] = [];
    page.on("websocket", (ws) => {
      const openLine = `[${nowIso()}]${cycleTag()} WS-OPEN ${ws.url()}`;
      lines.push(openLine);
      timelineLog.push(openLine);
      ws.on("close", () => {
        const l = `[${nowIso()}]${cycleTag()} WS-CLOSE ${ws.url()}`;
        lines.push(l);
        timelineLog.push(l);
      });
      ws.on("socketerror", (e) => {
        const l = `[${nowIso()}]${cycleTag()} WS-ERR ${ws.url()} ${e}`;
        lines.push(l);
        timelineLog.push(l);
      });
      ws.on("framesent", (f) => {
        const l = `[${nowIso()}]${cycleTag()} WS-SENT ${ws.url()} ${truncate(String(f.payload), WS_FRAME_LIMIT)}`;
        lines.push(l);
        if (verbose) timelineLog.push(l);
      });
      ws.on("framereceived", (f) => {
        const l = `[${nowIso()}]${cycleTag()} WS-RECV ${ws.url()} ${truncate(String(f.payload), WS_FRAME_LIMIT)}`;
        lines.push(l);
        if (verbose) timelineLog.push(l);
      });
    });
    await use(lines);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "websocket.log");
      await safeWrite(p, lines.join("\n"));
      const attachSuffix = `${RUN_CORRELATION_ID}__attempt-${testInfo.retry}`;
      await testInfo.attach(`websocket__${attachSuffix}.log`, { path: p, contentType: "text/plain" });
    }
  },
});

export { expect };
export type { Page };
