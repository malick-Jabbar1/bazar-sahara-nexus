import { test as base, expect, Page, BrowserContext } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";

/**
 * Drop-in test fixture that captures extra failure artifacts useful for
 * realtime/visual specs:
 *  - HAR (network log) per test, kept on failure
 *  - Console messages (with timestamps) — including WebSocket open/close
 *    events surfaced via `page.on('websocket', ...)`
 *
 * Specs opt-in by importing `test` from this file instead of @playwright/test.
 *
 *   import { test, expect } from "./fixtures/captureArtifacts";
 */

type Fixtures = {
  consoleLog: string[];
  wsLog: string[];
};

function nowIso() {
  return new Date().toISOString();
}

async function safeWrite(path: string, body: string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, body, "utf8");
}

export const test = base.extend<Fixtures>({
  context: async ({ context, browserName }, use, testInfo) => {
    const harPath = join(testInfo.outputDir, "network.har");
    await mkdir(dirname(harPath), { recursive: true });
    // Re-route everything through HAR recorder; Playwright will write on close().
    await (context as BrowserContext).routeFromHAR(harPath, {
      url: "**/*",
      update: true,
      updateMode: "full",
      updateContent: "embed",
    }).catch(() => {/* older Playwright: silently skip */});
    await use(context);
    // Drop HAR unless this test failed
    try {
      if (testInfo.status === "passed") {
        // best-effort cleanup; ignore errors
        await import("node:fs/promises").then((fs) => fs.rm(harPath).catch(() => {}));
      } else {
        await testInfo.attach("network.har", { path: harPath, contentType: "application/json" });
      }
    } catch { /* noop */ }
  },

  consoleLog: async ({ page }, use, testInfo) => {
    const lines: string[] = [];
    page.on("console", (msg) => {
      lines.push(`[${nowIso()}] ${msg.type().toUpperCase()} ${msg.text()}`);
    });
    page.on("pageerror", (err) => {
      lines.push(`[${nowIso()}] PAGEERROR ${err.message}`);
    });
    await use(lines);
    if (testInfo.status !== "passed") {
      const p = join(testInfo.outputDir, "console.log");
      await safeWrite(p, lines.join("\n"));
      await testInfo.attach("console.log", { path: p, contentType: "text/plain" });
    }
  },

  wsLog: async ({ page }, use, testInfo) => {
    const lines: string[] = [];
    page.on("websocket", (ws) => {
      lines.push(`[${nowIso()}] WS-OPEN ${ws.url()}`);
      ws.on("close", () => lines.push(`[${nowIso()}] WS-CLOSE ${ws.url()}`));
      ws.on("socketerror", (e) => lines.push(`[${nowIso()}] WS-ERR ${ws.url()} ${e}`));
      ws.on("framesent", (f) =>
        lines.push(`[${nowIso()}] WS-SENT ${ws.url()} ${String(f.payload).slice(0, 200)}`),
      );
      ws.on("framereceived", (f) =>
        lines.push(`[${nowIso()}] WS-RECV ${ws.url()} ${String(f.payload).slice(0, 200)}`),
      );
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
