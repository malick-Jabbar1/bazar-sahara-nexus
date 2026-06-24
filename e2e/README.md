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

