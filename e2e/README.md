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
