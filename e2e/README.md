# End-to-end tests (Playwright)

Covers admin sign-in, RoleGate handling, smoke checks for every main navigation
route, key interactions (filters, dialogs, exports), and full-scope audit log
PDF download verification.

## One-time setup (run locally — Playwright browsers don't run in the Lovable preview sandbox)

```bash
npm i -D @playwright/test
npx playwright install
```

## Run

```bash
# Start the dev server in another terminal:
npm run dev

# Then in this terminal:
E2E_BASE_URL=http://localhost:5173 \
E2E_ADMIN_EMAIL=you@example.com \
E2E_ADMIN_PASSWORD=YourPassword! \
  npx playwright test
```

The admin account must already exist and have the `admin` role (first sign-up
on a fresh project automatically gets it).

## Files

- `playwright.config.ts` — config, base URL, chromium project
- `e2e/helpers.ts` — `loginAsAdmin`, `waitForRoleGate`, `smokeCheckRoute`, `ADMIN_ROUTES`
- `e2e/nav-smoke.spec.ts` — smoke test for every gated admin route
- `e2e/interactions.spec.ts` — Products filter/dialog/backup CSV + Audit Log chips + full-scope PDF download (validates `%PDF-` header and embedded "Audit Log Report" text)
- `e2e/suppliers.spec.ts` — Suppliers CRUD (add → edit → disable → delete with confirm dialog) and search/country/currency/payment/onlyActive filters
- `e2e/audit-export.spec.ts` — Asserts the export-scope confirm dialog and verifies CSV row counts match "Showing X-Y of Z" for both filtered and page exports (plus PDF validity)
- `e2e/products-responsive.spec.ts` — Resizes viewport to desktop/tablet/mobile and asserts the Export/Import/Backup/Add header buttons stay within bounds and wrap onto multiple rows

## CI

`.github/workflows/e2e.yml` runs the suite on push/PR with cached Playwright browsers. Add repo secrets `E2E_ADMIN_EMAIL` and `E2E_ADMIN_PASSWORD` (admin account on the target backend).

## Re-running the export-scope Playwright tests locally

The CSV/PDF export-scope specs are the most flake-prone part of the suite
(file downloads, dialog focus traps, pagination). To reproduce a CI failure
locally:

```bash
# 1. Build + start the preview server in another terminal:
bun run build
bun run preview --port 4173 --host 127.0.0.1

# 2. Pin the viewport just like CI does and run the export-scope specs only.
#    Desktop matrix:
E2E_VIEWPORT_WIDTH=1280 E2E_VIEWPORT_HEIGHT=800 \
E2E_BASE_URL=http://localhost:4173 \
E2E_ADMIN_EMAIL=you@example.com E2E_ADMIN_PASSWORD=YourPassword! \
  bunx playwright test \
    e2e/suppliers-export-scope-dialog.spec.ts \
    e2e/suppliers-export-scope-filter-matrix.spec.ts \
    e2e/suppliers-export-scope-live-update.spec.ts \
    e2e/suppliers-export-scope-a11y.spec.ts \
    e2e/suppliers-export-scope-a11y-transitions.spec.ts \
    e2e/suppliers-export-scope-ids.spec.ts \
    e2e/suppliers-export-scope-ids-pagination.spec.ts \
    --retries=3

# 3. Mobile matrix (matches the second CI step):
E2E_VIEWPORT_WIDTH=390 E2E_VIEWPORT_HEIGHT=844 \
  bunx playwright test e2e/suppliers-export-scope-*.spec.ts --retries=3

# 4. Unit tests for the pure filter + PDF/CSV parsers:
bunx vitest run src/lib/exportScopeFilter.test.ts e2e/exportParsers.test.ts
```

`--retries=3` mirrors CI so per-attempt artifacts land in
`test-results/<spec>-<test>-retry<N>/`.

## Interpreting CI failure artifacts

When the export-scope job fails on GitHub Actions, four artifacts are
uploaded (every attempt, not just the last):

| Artifact                          | What's inside                                                                       | Use it to…                                                                          |
| --------------------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `playwright-report`               | The full HTML report (`playwright-report/index.html`)                               | Browse failures + traces in a UI — open `index.html` locally                        |
| `playwright-failure-artifacts`    | `*.zip` traces, `*.png` screenshots, `*.webm` videos, plus `trace/` & `attachments/` | Drag a `*.zip` into <https://trace.playwright.dev> to step through the failing run |
| `playwright-downloads`            | Every `*.csv` / `*.pdf` the test downloaded, per attempt                            | Diff the downloaded export against `scopeIds(SEED, filters, …)` expected IDs        |
| `playwright-logs`                 | `preview.log` (server) + per-test `stdout.txt` / `stderr.txt`                       | Spot 500s / hydration errors / "Connection reset" between attempts                  |
| `playwright-junit`                | `results.xml`                                                                       | Feed into your CI dashboard / annotate failed jobs                                  |

Typical triage flow for an export-scope failure:

1. Open `playwright-report` to find the failing test name and viewport.
2. Grab the matching `*.zip` from `playwright-failure-artifacts` and open
   it in `trace.playwright.dev` — the timeline shows the dialog state,
   network downloads, and the last DOM snapshot.
3. Open the matching file under `playwright-downloads` and run the
   `parseCsv` / `extractPdfText` helpers from `e2e/exportParsers.ts` (or
   the vitest suite) to confirm whether the IDs in the file actually drift
   from `scopeIds(…)`, or whether the dialog selected the wrong scope.
4. If steps 1-3 look fine, check `preview.log` for backend errors at the
   timestamp of the failed attempt.

## Suppliers visual regression tests

`e2e/suppliers-visual-regression.spec.ts` uses Playwright's `toHaveScreenshot`
to snapshot the Suppliers page (table/cards + filters) and the Add-Supplier
modal at the mobile (390x844) and tablet (820x1180) breakpoints. Baselines are
checked into `e2e/suppliers-visual-regression.spec.ts-snapshots/`.

### Running locally

```bash
# Same env as every other E2E spec
bun run build
bun run preview --port 4173 --host 127.0.0.1 &

E2E_BASE_URL=http://localhost:4173 \
E2E_ADMIN_EMAIL=you@example.com E2E_ADMIN_PASSWORD=YourPassword! \
  bunx playwright test e2e/suppliers-visual-regression.spec.ts
```

A diff failure produces three files per failing assertion under
`test-results/<spec>/`:

| File             | Meaning                                |
| ---------------- | -------------------------------------- |
| `*-expected.png` | The committed baseline                 |
| `*-actual.png`   | What this run actually rendered        |
| `*-diff.png`     | Pixel diff (red = regression)          |

### Updating baselines safely

Only update a baseline once you've **visually confirmed** the new screenshot
is correct (no unintended layout shift, no leaked dynamic text).

```bash
# Re-record everything in this spec
bunx playwright test e2e/suppliers-visual-regression.spec.ts --update-snapshots

# Or target a single test by title
bunx playwright test e2e/suppliers-visual-regression.spec.ts \
  -g "page layout (table/cards + filters + header)" --update-snapshots
```

Always re-record from a **deterministic** baseline:

1. Run with the same viewport (`E2E_VIEWPORT_WIDTH/HEIGHT`) the spec uses
   (the spec pins viewport via `test.use`, but CI also pins via env).
2. The spec seeds suppliers via `installSupplierSeed(page)` in
   `beforeEach` so rows don't drift run-to-run. Don't disable that.
3. Animations are disabled in the spec already (`animations: "disabled"`)
   — re-recording without this flag will produce flaky baselines.

### Masking dynamic counters

Anything that changes between runs (the "X of Y suppliers" badge, sync
indicator, dates) must be passed to `toHaveScreenshot({ mask: [...] })`
or it will cause repeated diff failures. The current spec masks:

```ts
const masks = [
  page.getByText(/\d+\s+of\s+\d+\s+suppliers/i),
  page.locator("[data-testid='sync-indicator'], time"),
];
await expect(page).toHaveScreenshot("suppliers-mobile.png", {
  mask: masks,
  maxDiffPixelRatio: 0.02,
  animations: "disabled",
});
```

When you add a new dynamic surface (e.g. a "last updated" timestamp), add a
locator for it to `masks` **before** re-recording the baseline. Verify the
generated PNG covers the dynamic region with a solid color before committing.

### CI

The `e2e` workflow runs `suppliers-visual-regression.spec.ts` on every PR
under both desktop and mobile viewports. On failure, the `*-actual.png` and
`*-diff.png` files are uploaded in the `playwright-failure-artifacts` artifact;
download them, inspect locally, and re-record baselines from a clean main
branch — never from a CI runner.


## Suppliers visual baselines — desktop vs mobile quick reference

Visual baselines live in `e2e/suppliers-visual-regression.spec.ts-snapshots/`
and are viewport-scoped — a desktop run will not satisfy a mobile baseline and
vice versa. Always re-record both when an intentional layout change lands.

### Local run

```bash
# Desktop baseline run (1280x800)
npm run e2e:suppliers:desktop -- e2e/suppliers-visual-regression.spec.ts

# Mobile baseline run (390x844)
npm run e2e:suppliers:mobile -- e2e/suppliers-visual-regression.spec.ts

# Cross-device sweep (mobile → tablet → desktop) to catch responsive regressions
npm run e2e:suppliers:matrix
```

### Updating baselines

Only update after eyeballing the new `*-actual.png`:

```bash
# Both viewports in one go
npm run e2e:visual:update

# Or one viewport at a time
npm run e2e:visual:update:desktop
npm run e2e:visual:update:mobile
```

Re-record from a clean local checkout — never from CI. The spec already
seeds suppliers via `installSupplierSeed()` and disables animations; do not
remove those guards or baselines will drift.

### CI artifact capture on failure

When a Suppliers screenshot assertion fails, the `e2e` workflow uploads
the following artifacts (each retained 14 days):

| Artifact                       | Contents                                                                |
| ------------------------------ | ----------------------------------------------------------------------- |
| `suppliers-visual-diffs`       | `*-diff.png`, `*-actual.png`, `*-expected.png` for every failed snapshot |
| `playwright-failure-artifacts` | Full `*.zip` traces, videos, screenshots for all attempts                |
| `realtime-visual-failure-logs` | `network.har`, `console.log`, `websocket.log`, `timeline.txt` for every failing realtime/visual/POS spec (not just chaos) |
| `playwright-report`            | HTML report — open `index.html` locally to browse failures               |
| `playwright-logs`              | `preview.log` + per-test `stdout`/`stderr`                               |

Triage flow for a visual diff failure:

1. Download `suppliers-visual-diffs` and open the `*-diff.png` — red pixels
   show what changed between baseline and the CI render.
2. If the change is intentional, pull the matching `*-actual.png` and
   compare against the committed baseline at the same path under
   `e2e/suppliers-visual-regression.spec.ts-snapshots/`.
3. Re-record locally with `npm run e2e:visual:update` and commit the new
   baselines. Never copy `*-actual.png` from a CI runner into the repo —
   font rendering and subpixel layout differ from local Chromium.

## Troubleshooting visual regression failures — where the PNGs live

Playwright stores three images next to every failing snapshot assertion in
`test-results/`:

```
test-results/
  suppliers-visual-regression-<test-title>-chromium[-retry<N>]/
    <baseline-name>-expected.png   ← the committed baseline
    <baseline-name>-actual.png     ← what this run rendered
    <baseline-name>-diff.png       ← red pixels = regression
```

In CI those files are uploaded as the `suppliers-visual-diffs` artifact (also
mirrored inside `playwright-failure-artifacts`). Download flow:

1. Open the failed GitHub Actions run → **Artifacts** panel → download
   `suppliers-visual-diffs.zip`.
2. Unzip locally — the directory mirrors `test-results/`, so the failing
   spec name and viewport (`-mobile` / `-desktop` suffix in the test
   title) are visible from the folder name.
3. Open the trio in your image viewer in this order:
   - `*-diff.png` first — red blobs show exactly what shifted.
   - `*-actual.png` next — confirm the new layout is intentional.
   - `*-expected.png` last — compare against the committed baseline at
     `e2e/suppliers-visual-regression.spec.ts-snapshots/<same-name>.png`.

Side-by-side comparison commands:

```bash
# macOS Preview — opens all three tiled
open path/to/*-diff.png path/to/*-actual.png path/to/*-expected.png

# Any OS — open in browser tabs
python3 -m http.server 8000 -d path/to/unzipped/folder
# then visit http://localhost:8000

# Pixel-level diff in the terminal (requires ImageMagick)
compare -metric AE path/to/*-expected.png path/to/*-actual.png /tmp/diff.png
```

If the diff is intentional, re-record locally with
`npm run e2e:visual:update` and commit the regenerated baselines. If it is
**not** intentional, the `*-actual.png` is your reproduction — open the
component and inspect at the same viewport (`E2E_VIEWPORT_WIDTH/HEIGHT`)
the failing job used.

### Rerunning only the visual suite (`e2e:visual:rerun`)

When iterating on a visual fix, skip the rest of the matrix. The script
accepts an **optional pattern** (any Playwright test-name fragment) so you
can target a single spec or a glob:

```bash
# Default — reruns suppliers-visual-regression.spec.ts at desktop viewport
npm run e2e:visual:rerun

# Mobile viewport for the same default suite
VIEWPORT=mobile npm run e2e:visual:rerun

# Custom pattern (any matching spec basename works)
npm run e2e:visual:rerun -- suppliers-visual-regression
npm run e2e:visual:rerun -- "suppliers-*"
VIEWPORT=tablet npm run e2e:visual:rerun -- suppliers-export-scope
```

The script reruns the matched specs with `--retries=2` so a flaky diff
doesn't masquerade as a real regression.

**When a spec fails**, the script prints the three artifact paths for the
first failing snapshot so you can open them immediately:

```text
[visual-rerun] First failing spec artifacts:
  expected: test-results/<spec>-<test>-retry1/<name>-expected.png
  actual:   test-results/<spec>-<test>-retry1/<name>-actual.png
  diff:     test-results/<spec>-<test>-retry1/<name>-diff.png
```

If more than one snapshot failed, the count of additional `-diff.png`
files is printed alongside the root (`test-results/`). Open them with the
same commands documented in the "Troubleshooting visual diffs" section
above.

## POS chaos / realtime reconnect spec

`e2e/pos-chaos-reconnect.spec.ts` rapidly toggles the realtime websocket
on a second browser session and asserts that supplier counts and the
dashboard "X of Y suppliers" figure converge after every cycle. CI runs
it alongside the realtime + visual suites and uploads the same artifacts
(trace, HAR, console, websocket.log) under
`realtime-visual-failure-logs`.

### Convergence / chaos tuning env vars — local vs CI

All variables below are honored by both `expectSupplierConvergence` (in
`e2e/supplierMetrics.ts`) and the chaos spec. Realtime/visual/axe specs
that assert supplier-count and dashboard totals go through the same
helper, so tweaking one variable retunes every spec.

| Var                         | Local default        | CI default             | Purpose                                              |
| --------------------------- | -------------------- | ---------------------- | ---------------------------------------------------- |
| `E2E_CHAOS_CYCLES`          | `4`                  | `4`                    | Number of disconnect/reconnect loops                 |
| `E2E_CHAOS_ADDS_PER_CYCLE`  | `2`                  | `2`                    | Mutations on session A per cycle                     |
| `E2E_CONVERGE_TIMEOUT_MS`   | `30000` (30s)        | `60000` (60s)          | Row-count convergence timeout                        |
| `E2E_HEADER_TIMEOUT_MS`     | `15000` (15s)        | `30000` (30s)          | Header-total ("X of Y suppliers") convergence timeout|
| `E2E_CONVERGE_INTERVALS`    | `500,1000,1500,2000` | `750,1500,2500,4000`   | Poll backoff cadence in ms (comma-separated)         |

Recommendations:

- **Local dev laptop**: keep defaults — realtime latency is usually
  sub-second, so tighter polling surfaces regressions faster.
- **Shared CI runners**: use the CI column above (already wired in
  `.github/workflows/e2e.yml`). The longer backoff avoids false
  failures when the runner is under load.
- **Very slow / long-haul CI**: raise `E2E_CONVERGE_TIMEOUT_MS` to
  `90000` and set intervals to `1000,2500,5000,7500`. Increase
  `E2E_CHAOS_CYCLES` only when hunting reconnect regressions — every
  extra cycle adds ~60s to the chaos spec's outer timeout.

### CI artifacts on chaos failure

When `pos-chaos-reconnect.spec.ts` fails, the dedicated
`pos-chaos-artifacts` upload contains:

| File                                       | Purpose                                                                          |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| `websocket.log`                            | Per-page WS-OPEN/WS-CLOSE/WS-SENT/WS-RECV lines from session B                    |
| `console.log`                              | Browser console + `pageerror` from session B                                     |
| `network.har`                              | Full network log so aborted `/realtime/v1/websocket` and REST calls are visible  |
| `chaos-timeline.txt`                       | Plain-text cycle-by-cycle timeline; header names the first failing cycle         |
| `chaos-suppliers-{desktop,tablet,mobile}-actual.png` | Post-failure screenshots of session B's Suppliers table + header, named to match the visual-diff convention |

The same files are also present in `realtime-visual-failure-logs` and
`suppliers-visual-diffs` (via the shared `*-actual.png` glob), so triage
can start from whichever artifact you already have open.


## Verbose WS + REST logging (`E2E_VERBOSE_LOGS`)

The `captureArtifacts` fixture (used by every realtime, visual, and POS
spec) records `network.har` + `console.log` + `websocket.log` +
`timeline.txt` on failure by default. WS frame payloads are truncated to
200 chars and REST bodies are not captured, so normal runs stay small.

For a one-off debug run — typically when convergence fails and you need
to see *what supabase returned* — set `E2E_VERBOSE_LOGS=1`:

```bash
E2E_VERBOSE_LOGS=1 bunx playwright test e2e/pos-chaos-reconnect.spec.ts
```

Effects:

- REST requests + responses (`/rest/v1/**`, `/auth/v1/**`) are appended to
  `console.log` and `timeline.txt` as `REST-REQ` / `REST-RES` lines,
  bounded to 2 KB per direction.
- WS frame bodies grow from 200 → 2000 chars and `WS-SENT` / `WS-RECV`
  lines are interleaved into `timeline.txt` (not just `websocket.log`).
- Total artifact size grows ~3–5×. Do not leave this on for regular CI
  runs.

On GitHub Actions there are two knobs, both on `workflow_dispatch`:

| Input                 | Effect                                                                                              |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| `verbose_logs`        | Forces `E2E_VERBOSE_LOGS=1` for the *entire* run. Loud, expensive, use only for one-off deep dives. |
| `verbose_on_failure`  | Default `true`. When the main run fails, a follow-up step reruns **only the failed specs** with `E2E_VERBOSE_LOGS=1` via `playwright test --last-failed`. Keeps normal runs quiet while still giving every flake a verbose second look. |

The verbose retry writes into `test-results/verbose-retry/` and its
artifacts are picked up by the same `realtime-visual-failure-logs`
upload as the primary run, so `timeline.txt` with `REST-REQ` /
`REST-RES` lines is available on the same PR without a manual rerun.

A meta spec — `e2e/verbose-logs-verify.spec.ts` — asserts that when
`E2E_VERBOSE_LOGS=1` is set the merged timeline actually contains
`REST-REQ` and `REST-RES` entries. It is skipped when the flag is off
and runs automatically inside the manual verbose workflow, catching any
regression that silently drops payload logging.

### `timeline.txt` — the file to open first

Every failing realtime/POS/visual test now attaches a merged
`timeline.txt` with `TEST-START` / `TEST-END` bookends and interleaved
`CONSOLE.*`, `PAGEERROR`, `WS-OPEN`, `WS-CLOSE`, and (when verbose)
`REST-REQ` / `REST-RES` events in real-time order. When a convergence
assertion fails, scroll to the `TEST-END status=failed` marker and read
backwards — you will usually see either a missing `WS-RECV` for the
INSERT event or a REST 4xx from Supabase within the last few seconds.



### Cross-attempt correlation & convergence metrics

Every artifact from a failing test is now prefixed with a stable
`runCorrelationId` and the attempt number, so you can line up the
original failure with each retry at a glance:

```
timeline__run-2026-07-15T10-11-22Z-a1b2c3__attempt-0.txt
timeline__run-2026-07-15T10-11-22Z-a1b2c3__attempt-1.txt
network__run-2026-07-15T10-11-22Z-a1b2c3__attempt-1.har
summary__run-2026-07-15T10-11-22Z-a1b2c3__attempt-1.html
```

CI sets `E2E_RUN_CORRELATION_ID` from the workflow run so the same ID
appears in the GitHub run name and in every uploaded artifact.
Locally it is generated once per `playwright test` invocation.

Alongside `summary.html`, every failure now also emits
`failure-summary.json` for CI consumption:

```json
{
  "runCorrelationId": "run-…",
  "specFile": "e2e/pos-chaos-reconnect.spec.ts",
  "testTitle": "POS chaos: rapid disconnect/reconnect …",
  "attempt": 1,
  "status": "failed",
  "artifacts": { "trace": "trace.zip", "har": "network.har", … },
  "convergence": {
    "expectedRows": 12, "actualRows": 10,
    "expectedHeaderTotal": 12, "actualHeaderTotal": 10,
    "cycle": 3, "message": "cycle 3",
    "timestamp": "2026-07-15T10:11:38.201Z"
  }
}
```

### Cycle-aware log lines

Chaos and multi-cycle specs call `setCurrentCycle(n)` at the top of
each cycle. While a cycle is active, every `CONSOLE.*`, `PAGEERROR`,
`WS-*`, and (verbose) `REST-*` line in `timeline.txt` is tagged with
`CYCLE=<n>` right after the timestamp:

```
[2026-07-15T10:11:38.187Z] CYCLE=3 WS-CLOSE wss://…/realtime/v1/websocket
[2026-07-15T10:11:38.201Z] CYCLE=3 REST-RES 200 https://…/rest/v1/suppliers …
```

`grep 'CYCLE=3' timeline.txt` scoped to a single failing cycle is now
the fastest way to reproduce which WS/REST event went missing.

### `E2E_SCREENSHOT_VIEWPORTS`

Which viewports get captured when supplier convergence fails.
Comma-separated subset of `mobile,tablet,desktop`. Defaults to all
three. Use `none` to skip extra screenshots entirely.

```bash
E2E_SCREENSHOT_VIEWPORTS=desktop bun x playwright test suppliers-realtime
E2E_SCREENSHOT_VIEWPORTS=none    bun x playwright test pos-chaos-reconnect
```

### Triage tooling: `failure-summary.json`, `cycle-events.json`, `summary.html`

Every failing spec now writes three machine-readable siblings next to
`trace.zip` / `network.har`:

| File                   | Purpose                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `failure-summary.json` | Spec + test title, `runCorrelationId`, attempt, status, expected vs actual convergence metrics, and relative paths to every artifact. |
| `cycle-events.json`    | All timeline events grouped by `CYCLE=n`, with per-cycle event kind counts (`WS-OPEN`, `REST-REQ`, …). Pinpoints the failing cycle without grepping. |
| `summary.html`         | Interactive triage dashboard. Auto-selects the failing cycle, filters events, and deep-links into `console.log` / `websocket.log` / `timeline.txt` via `#CYCLE=n`. |

#### `scripts/print-failure-summary.mjs`

```bash
# Human-readable (default): scans test-results/ recursively.
node scripts/print-failure-summary.mjs

# One or more explicit summary files or directories:
node scripts/print-failure-summary.mjs test-results/pos-chaos-reconnect/failure-summary.json

# GitHub Actions annotations (::error::) with expected vs actual deltas
# and which metric diverged most:
node scripts/print-failure-summary.mjs --github

# Structured JSON for CI pipelines (jq-friendly). Combine with --github
# to also emit annotations after the JSON document:
node scripts/print-failure-summary.mjs --json | jq '.records[].failingCycle'
node scripts/print-failure-summary.mjs --json --github

# Optional: exit non-zero when any failure summary was found (gate mode).
node scripts/print-failure-summary.mjs --fail-on-any
```

The `--github` annotation includes the supplier-count delta and
highlights the worst-diverged metric so the PR checks tab tells you at
a glance whether the table rows or the dashboard header drifted more:

```
::error file=e2e/pos-chaos-reconnect.spec.ts,title=E2E convergence failure::
  POS chaos … — convergence failed (cycle=3):
  rows expected=12 actual=10 delta=-2,
  header expected=12 actual=11 delta=-1
  [worst=supplierRows -2]
```

The printer has unit tests in `scripts/print-failure-summary.test.mjs`
that cover the arg parser, delta computation, and structured record
shape — run them with `npm test`.

#### `summary.html` cycle selector

Open `summary.html` in a browser (or via `npx serve test-results/`)
and use the **Filter by cycle** dropdown. Two download buttons are
available for the currently selected cycle:

- **Download filtered events** — plain-text list of the events for that
  cycle only (fastest to paste into a bug report).
- **Download cycle bundle** — a single `cycle-<n>-bundle.txt` with
  sectioned `CONSOLE` / `WEBSOCKET` / `REST` / `OTHER` slices plus the
  cycle-filtered `timeline.txt` and the full `network.har` (JSON)
  inlined at the bottom. Requires serving over `http://` so `fetch()`
  can read the sibling files — opening `summary.html` directly via
  `file://` yields just the in-memory event slices.


### Schema validation, `--cycle`, and per-cycle bundles

`scripts/print-failure-summary.mjs` validates both `failure-summary.json`
and `cycle-events.json` against a strict schema before reporting. A
missing or mistyped field fails fast with a precise message
(`failure-summary.json.convergence.actualHeaderTotal: required number`)
instead of printing `undefined`.

```bash
# Target a specific failing cycle instead of auto-detection
node scripts/print-failure-summary.mjs --cycle 3

# Emit structured JSON (includes `divergences[]` with expected/actual/delta
# per metric, plus `topMetric`) and write per-cycle bundles
node scripts/print-failure-summary.mjs --json --cycle 3 --bundle-dir cycle-bundles
```

Each bundle directory contains `console.cycle-N.log`,
`websocket.cycle-N.log`, `timeline.cycle-N.txt`,
`cycle-events.cycle-N.json`, `network.har`, `summary.html`, and a
`bundle-manifest.json`. CI uploads them as the standalone
`cycle-bundle__<job>__attempt-N__run-N` artifact on failure.


### `--validate-only`, schema versions, and `--csv`

Both JSON artifacts now carry a `schemaVersion` field (currently `2`).
Artifacts written before versioning existed have no field and are
validated as legacy **v1** (relaxed requirements); a version newer than
the printer understands is validated against the newest known version
with a warning instead of hard-failing.

```bash
# Pure schema gate — prints every problem with its exact JSON path and
# exits non-zero if anything is malformed. Also checks the sibling
# cycle-events.json when present.
node scripts/print-failure-summary.mjs --validate-only
node scripts/print-failure-summary.mjs --validate-only test-results/pos-chaos-reconnect

# CSV of the stable divergences list for CI dashboards
node scripts/print-failure-summary.mjs --csv=divergences.csv
node scripts/print-failure-summary.mjs --csv            # stdout
```

CSV columns (stable order): `runCorrelationId, specFile, testTitle,
attempt, cycle, metricKey, expected, actual, delta, diverged, topMetric,
summaryPath` — one row per metric per failure.

When validation fails, `summary.html` renders a red **“Schema validation
failed”** banner at the top listing the exact missing/malformed JSON
paths (e.g. `failure-summary.json.testId — required string, got
undefined`), so triage starts from the artifact itself.

### Batch schema validation & CI reports

```bash
# Validate many summaries at once — per-file PASS/FAIL report, exits 1 on any failure
node scripts/print-failure-summary.mjs --validate-many test-results/**/failure-summary.json

# Structured result for CI (failing schemaVersion, missing/invalid JSON paths, messages)
node scripts/print-failure-summary.mjs --validate-only --report-json validation-report.json

# Disable the automatic v1 → v2 migration to see raw legacy failures
node scripts/print-failure-summary.mjs --validate-only --no-migrate
```

Legacy (undeclared / v1) artifacts are migrated to v2 in memory before validation:
`testId` is derived from `specFile › testTitle`, `status` defaults to `failed`, and
`attempt` to `0`. Every assumption is printed as a `migrated:` line and stored in the
report's `migrations[]` / `migrationTrace[]` — required fields that can't be derived
still fail.

`summary.html`'s schema banner links each invalid JSON path directly to the artifact it
lives in (`failure-summary.json`, `cycle-events.json`, or the cycle bundle), and prints
the `migrationTrace[]` entry for that path underneath it — e.g.
`↳ v1 → v2 migration: DERIVED → "e2e/a.spec.ts › converges" from specFile, testTitle`.
A full **Legacy migration (v1 → v2)** list is rendered above the convergence table
whenever any field was assumed/defaulted/derived, even if validation passes.

#### Cycle bundle format (what `--validate-many` expects)

"Download cycle bundle" in the summary.html cycle inspector writes
`cycle-<n>-bundle.txt` (or `cycle-__all__-bundle.txt`). Any path matching
`*bundle*.txt` is treated as a bundle and validated **as a unit** — both embedded JSON
documents must pass.

The file is plain text: two header lines, then sections delimited by
`===== TITLE =====` on their own line, body until the next header.

```text
Cycle bundle for cycle=2
Generated at 2026-08-10T08:00:00.000Z

===== CONSOLE (12) =====
<console lines for the selected cycle>
===== WEBSOCKET (4) =====
===== REST (7) =====
===== OTHER (0) =====
===== failure-summary.json (raw JSON) =====
{ …verbatim failure-summary.json… }
===== cycle-events.json (raw JSON) =====
{ …verbatim cycle-events.json… }
===== timeline.txt (cycle-filtered) =====
<timeline lines containing CYCLE=<n>>
===== network.har (raw JSON) =====
{ …HAR… }
```

Rules the parser relies on:

- Section titles are matched by substring, so only `failure-summary.json` and
  `cycle-events.json` must appear in their titles; the ` (raw JSON)` suffix is cosmetic.
- Both JSON documents are **inlined at render time**, so a bundle downloaded from a
  `file://` page still validates. `timeline.txt` / `network.har` are fetched and fall
  back to `(unavailable — open summary.html over http to include)`; that placeholder is
  ignored for the log sections and reported as an error for the JSON sections.
- Results are reported per document as `cycle-2-bundle.txt#failure-summary.json` and
  `cycle-2-bundle.txt#cycle-events.json`; a missing document is a failure.

```bash
# Validate a downloaded bundle (both JSON docs at once)
node scripts/print-failure-summary.mjs --validate-many cycle-2-bundle.txt
```

#### `--annotate-from` (report → GitHub annotations)

`--annotate-from <report.json>` reads a document produced by `--report-json` and emits
annotations without re-parsing console output, so annotations can never drift from the
machine-readable report. It expects the report shape:

```jsonc
{
  "reportVersion": 1,
  "ok": false,
  "files": [
    {
      "file": "cycle-2-bundle.txt#cycle-events.json",
      "bundle": "cycle-2-bundle.txt",      // used as the annotation `file=` when present
      "kind": "cycle-events",
      "status": "fail",                     // only "fail" entries produce ::error
      "errors": [{ "path": "…cycle-events.json.cycles", "message": "expected array, got string", "missing": false }],
      "migrationTrace": [                   // every non-"upgraded" entry produces ::notice
        { "path": "failure-summary.status", "field": "status", "action": "assumed",
          "value": "failed", "sourceFields": [], "fromVersion": null, "toVersion": 2,
          "reason": "legacy summaries were only written on failure" }
      ]
    }
  ]
}
```

Output: one `::error file=…,title=Schema validation failed (<kind>)::<first failing
path>: <message> (+N more)` per failing file, then one `::notice … Legacy field
<action>::<path> = <value> from <sourceFields> — <reason>` per migration entry.

```bash
node scripts/print-failure-summary.mjs --validate-many "test-results/**/failure-summary.json" \
  --report-json validation-report.json || true
node scripts/print-failure-summary.mjs --annotate-from validation-report.json --github
```

#### `--annotations-json` (machine-readable annotations)

`--annotate-from` always prints workflow commands to stdout. Add
`--annotations-json <path>` to also write the same annotations as structured JSON —
one object per emitted line, in the same order — so a PR-comment bot or a dashboard
step can consume them without parsing `::error` text.

```bash
node scripts/print-failure-summary.mjs --annotate-from validation-report.json \
  --github --annotations-json annotations.json
```

```jsonc
{
  "annotationsVersion": 1,
  "ok": false,
  "errorCount": 1,
  "noticeCount": 3,
  "annotations": [
    {
      "level": "error",
      "file": "cycle-2-bundle.txt",          // annotation target (bundle when present)
      "artifact": "cycle-2-bundle.txt#cycle-events.json",
      "kind": "cycle-events",
      "title": "Schema validation failed (cycle-events)",
      "message": "cycle-events.json.cycles: expected array, got string",
      "path": "cycle-events.json.cycles",     // first failing path
      "paths": ["cycle-events.json.cycles"],  // every failing path for the file
      "schemaVersion": 2,
      "declaredSchemaVersion": 2
    },
    {
      "level": "notice",
      "file": "test-results/…/failure-summary.json",
      "title": "Legacy field derived",
      "path": "failure-summary.testId",
      "action": "derived",
      "value": "e2e/a.spec.ts › converges",
      "sourceFields": ["specFile", "testTitle"],
      "fromVersion": null,
      "toVersion": 2,
      "reason": "derived from specFile/testTitle"
    }
  ]
}
```

`ok` is `false` whenever any `error` annotation exists. `--annotations-json` never
changes the exit code on its own; combine with `--fail-on-any` to gate the job.

### Worked CLI examples (copy-paste)

```bash
# 1. Healthy run — every artifact validates, exit 0.
node scripts/print-failure-summary.mjs --validate-many test-results/**/failure-summary.json
#   ✓ PASS v2   test-results/pos-chaos/failure-summary.json
#   1 passed, 0 failed, 0 migrated (v1 → v2)

# 2. Broken fields — exit 1, every bad path named with file#document prefix.
node scripts/print-failure-summary.mjs --validate-many cycle-2-bundle.txt
#   ✗ FAIL v2   cycle-2-bundle.txt#failure-summary.json  [bundle]
#   ✗ FAIL v2   cycle-2-bundle.txt#cycle-events.json  [bundle]
#     - cycle-2-bundle.txt#failure-summary.json.testId: required string, got undefined
#     - cycle-2-bundle.txt#failure-summary.json.attempt: expected finite number, got string
#     - cycle-2-bundle.txt#cycle-events.json.cycles: expected array, got string
#     - cycle-2-bundle.txt#cycle-events.json.cycles[0].kinds: expected object, got array
#   0 passed, 2 failed

# 3. Legacy v1 artifact — migrated, reported, and still validated.
node scripts/print-failure-summary.mjs --validate-many legacy/failure-summary.json
#   ✓ PASS v1*  legacy/failure-summary.json
#     derived: failure-summary.testId = "e2e/a.spec.ts › converges" ← specFile, testTitle
#     assumed: failure-summary.status = "failed"
#     defaulted: failure-summary.attempt = 0
#   (add --no-migrate to see the raw legacy failures instead)

# 4. Full CI shape: validate → report → annotate (console + JSON), then gate.
node scripts/print-failure-summary.mjs --validate-many "test-results/**/*.json" \
  --report-json validation-report.json || true
node scripts/print-failure-summary.mjs --annotate-from validation-report.json \
  --github --annotations-json annotations.json --fail-on-any
#   ::error file=cycle-2-bundle.txt,title=Schema validation failed (cycle-events)::cycle-events.json.cycles: expected array, got string (+1 more)
#   ::notice file=legacy/failure-summary.json,title=Legacy field derived::failure-summary.testId = "e2e/a.spec.ts › converges" from specFile, testTitle — derived from specFile/testTitle
#   Wrote annotations.json (1 error, 3 notice annotations)
```

Exit codes: `--validate-many` / `--validate-only` / `--report-json` exit `1` on any
schema failure. `--annotate-from` exits `0` unless `--fail-on-any` is given (so the
annotation step never masks the validation step's own result).

#### `--annotations-json-summary` (human-readable twin)

Writes the same annotations as Markdown, alongside `annotations.json`, so the
report can be opened straight from the CI artifact list or pasted into a PR
comment. Path defaults to the JSON path with a `.md` extension
(`out/ann.json` → `out/ann.md`), or `annotations.md` when `--annotations-json`
is absent.

```bash
node scripts/print-failure-summary.mjs --annotate-from validation-report.json \
  --github --annotations-json annotations.json --annotations-json-summary annotations.md
```

```markdown
# E2E artifact validation — annotations

- Result: **FAIL**
- Errors: 1
- Notices (legacy migration): 3
- Source report: `validation-report.json`

## Errors

### `cycle-2-bundle.txt` — cycle-events · schema v2
Document: `cycle-2-bundle.txt#cycle-events.json`

- `cycle-events.json.cycles`
- `cycle-events.json.testTitle`

> cycle-events.json.cycles: expected array, got string (+1 more)

## Legacy migration (v1 → v2)

| file | path | action | value | source fields | reason |
| --- | --- | --- | --- | --- | --- |
| `legacy/failure-summary.json` | `failure-summary.testId` | derived | `"e2e/a.spec.ts › converges"` | `specFile`, `testTitle` | derived from specFile/testTitle |
```

Unlike the `::error` lines (which carry only the first failing path plus a
`+N more` counter), the Markdown lists **every** failing path per file.

### `--sort-paths` (deterministic ordering)

Filesystem scan order, glob expansion and `readdir` differ between Linux, macOS
and Windows runners, which makes a raw diff of two `validation-report.json`
files noisy even when nothing about the failures changed. `--sort-paths` forces a
stable order in both the console table and the JSON documents:

- files sorted by `(summary, file, kind)`,
- `errors[]` sorted by `(path, message)`,
- `missingPaths` / `invalidPaths` / `migrations` / `warnings` sorted and deduplicated,
- `migrationTrace[]` sorted by `(path, action)`.

The written report gains `"sorted": true`. Sorting is idempotent and
input-order independent, so two runs over the same artifacts in a different
scan order produce byte-identical reports (modulo `generatedAt`):

```bash
node scripts/print-failure-summary.mjs --validate-many test-results --sort-paths \
  --report-json validation-report.json
node scripts/print-failure-summary.mjs --annotate-from validation-report.json \
  --github --sort-paths --annotations-json annotations.json
```

### `--schema-version N` (strict version override)

Validates every document as schema version `N` (1…2) regardless of what it
declares — the way to hold a bundle to v2 when `schemaVersion` is missing,
wrong-typed, or inconsistent between the two embedded documents.

```bash
# Hold a legacy bundle to the real v2 contract (no silent migration).
node scripts/print-failure-summary.mjs --validate-many cycle-2-bundle.txt \
  --schema-version 2 --no-migrate
#   ✗ FAIL v2!  cycle-2-bundle.txt#failure-summary.json  [bundle]
#     ! failure-summary.json: no schemaVersion field — forced to v2 by --schema-version
#     - cycle-2-bundle.txt#failure-summary.json.testId: required string, got undefined
#   * = undeclared schemaVersion, ! = forced by --schema-version
```

The declared value is never hidden: it is still reported as
`declaredSchemaVersion` (and `forcedSchemaVersion` records the override), and a
disagreement between declared and forced version surfaces as a warning. Combine
with `--no-migrate` for the strictest possible gate; leave migration on to see
what a v1 → v2 upgrade would fix first.

### Embedded validation report in summary.html

`summary.html` inlines the **same structured document** as
`--report-json` (`reportVersion`, per-file `status` / `schemaVersion` /
`declaredSchemaVersion` / `missingPaths` / `invalidPaths` / `errors[]` /
`migrationTrace[]`), under **Machine-readable validation result**:

- a per-path table pairing each failing path with its v1 → v2 migration
  explanation (or "no migration applies"),
- the full JSON in a collapsible `<details>` block,
- **Download validation-report.json** and **Copy JSON** buttons,
- `window.EMBEDDED_VALIDATION_REPORT` for console/scripted access,
- a `===== validation-report.json (raw JSON) =====` section inside the
  downloaded cycle bundle, so offline triage keeps the machine-readable result.

Override it with `renderSummaryHtml({ validationReport })`; pass `generatedAt`
to pin the timestamp in snapshots.

#### Coverage

- `e2e/cycle-bundle-validate.spec.ts` — real download from summary.html, healthy and
  broken-field bundles.
- `e2e/cycle-bundle-fuzz.spec.ts` — downloads bundles with JSON corrupted in seven
  different ways (missing fields, wrong primitives, nulls, array/object confusion,
  malformed cycle entries, bad `schemaVersion`, empty document) and asserts
  `--validate-many` reports **exactly** the broken paths — no false positives.
- `scripts/annotate-from-report.test.mjs` — report → console annotation parity plus
  `--annotations-json` structure.
- `scripts/validate-options.test.mjs` — `--schema-version`, `--sort-paths`
  (including byte-identical reports across shuffled inputs) and
  `--annotations-json-summary`.
- `e2e/summaryHtmlValidationReport.test.ts` — the embedded `--report-json`
  payload in summary.html and its per-path/migration table.
- `e2e/summaryHtmlMigration.test.ts` — snapshots of the summary.html schema banner and
  `migrationTrace[]` rendering, locking the exact error paths at schema v2. The pure
  renderer lives in `e2e/fixtures/summaryHtml.ts` (no Playwright import) so vitest can
  render it directly; `captureArtifacts.ts` re-exports it.

