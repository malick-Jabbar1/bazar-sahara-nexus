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
