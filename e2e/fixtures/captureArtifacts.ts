import { test as base, expect, Page, BrowserContext } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";

/**
 * Drop-in test fixture that captures extra failure artifacts useful for
 * realtime/visual specs:
 *  - HAR (network log) per test, kept on failure
 *  - Console messages (with timestamps) — including page errors
 *  - WebSocket open/close/frame events via `page.on('websocket', ...)`
 *  - A plain-text `timeline.txt` merging console + WS + (optional) REST
 *    events in chronological order — the single artifact to open first
 *    when a realtime/POS test fails.
 *
 * Set `E2E_VERBOSE_LOGS=1` to also record REST request/response payloads
 * (bounded to 2 KB per direction) and full WS frames. Off by default so
 * normal runs stay small; CI can toggle it on for a single debug run.
 *
 * Specs opt-in by importing `test` from this file instead of @playwright/test.
 *
 *   import { test, expect } from "./fixtures/captureArtifacts";
 */

const VERBOSE = process.env.E2E_VERBOSE_LOGS === "1" || process.env.E2E_VERBOSE_LOGS === "true";
const WS_FRAME_LIMIT = VERBOSE ? 2000 : 200;
const REST_BODY_LIMIT = 2000;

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
    try {
      if (testInfo.status === "passed") {
        await import("node:fs/promises").then((fs) => fs.rm(harPath).catch(() => {}));
      } else {
        await testInfo.attach("network.har", { path: harPath, contentType: "application/json" });
      }
    } catch { /* noop */ }
  },

  timelineLog: async ({ page }, use, testInfo) => {
    const lines: string[] = [];
    lines.push(`[${nowIso()}] TEST-START ${testInfo.titlePath.join(" › ")} verbose=${VERBOSE}`);
    await use(lines);
    lines.push(`[${nowIso()}] TEST-END status=${testInfo.status}`);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "timeline.txt");
      await safeWrite(p, lines.join("\n"));
      await testInfo.attach("timeline.txt", { path: p, contentType: "text/plain" });
    }
  },

  consoleLog: async ({ page, timelineLog }, use, testInfo) => {
    const lines: string[] = [];
    page.on("console", (msg) => {
      const line = `[${nowIso()}] CONSOLE.${msg.type().toUpperCase()} ${msg.text()}`;
      lines.push(line);
      timelineLog.push(line);
    });
    page.on("pageerror", (err) => {
      const line = `[${nowIso()}] PAGEERROR ${err.message}`;
      lines.push(line);
      timelineLog.push(line);
    });
    // Optional verbose REST logging — useful when convergence fails and
    // we need to see what supabase/rest returned.
    if (VERBOSE) {
      page.on("request", (req) => {
        const url = req.url();
        if (!/\/rest\/v1\/|\/auth\/v1\/|\/realtime\/v1\//.test(url)) return;
        let body = "";
        try { body = req.postData() ?? ""; } catch { /* noop */ }
        const line = `[${nowIso()}] REST-REQ ${req.method()} ${url} ${truncate(body, REST_BODY_LIMIT)}`;
        lines.push(line);
        timelineLog.push(line);
      });
      page.on("response", async (res) => {
        const url = res.url();
        if (!/\/rest\/v1\/|\/auth\/v1\//.test(url)) return;
        let body = "";
        try { body = truncate(await res.text(), REST_BODY_LIMIT); } catch { /* noop */ }
        const line = `[${nowIso()}] REST-RES ${res.status()} ${url} ${body}`;
        lines.push(line);
        timelineLog.push(line);
      });
    }
    await use(lines);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "console.log");
      await safeWrite(p, lines.join("\n"));
      await testInfo.attach("console.log", { path: p, contentType: "text/plain" });
    }
  },

  wsLog: async ({ page, timelineLog }, use, testInfo) => {
    const lines: string[] = [];
    page.on("websocket", (ws) => {
      const openLine = `[${nowIso()}] WS-OPEN ${ws.url()}`;
      lines.push(openLine);
      timelineLog.push(openLine);
      ws.on("close", () => {
        const l = `[${nowIso()}] WS-CLOSE ${ws.url()}`;
        lines.push(l);
        timelineLog.push(l);
      });
      ws.on("socketerror", (e) => {
        const l = `[${nowIso()}] WS-ERR ${ws.url()} ${e}`;
        lines.push(l);
        timelineLog.push(l);
      });
      ws.on("framesent", (f) => {
        const l = `[${nowIso()}] WS-SENT ${ws.url()} ${truncate(String(f.payload), WS_FRAME_LIMIT)}`;
        lines.push(l);
        if (VERBOSE) timelineLog.push(l);
      });
      ws.on("framereceived", (f) => {
        const l = `[${nowIso()}] WS-RECV ${ws.url()} ${truncate(String(f.payload), WS_FRAME_LIMIT)}`;
        lines.push(l);
        if (VERBOSE) timelineLog.push(l);
      });
    });
    await use(lines);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "websocket.log");
      await safeWrite(p, lines.join("\n"));
      await testInfo.attach("websocket.log", { path: p, contentType: "text/plain" });
    }
  },
});

export { expect };
export type { Page };
