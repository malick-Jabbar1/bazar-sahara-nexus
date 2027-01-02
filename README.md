# MJ Traders Karyana POS

A grocery-store point-of-sale app for MJ Traders, powered by Pioneer Digital Solutions.

## Current capabilities

- Product CRUD, stock adjustments, inventory alerts, purchase orders, and supplier management.
- Sales, customers, returns, coupons, loyalty, expenses, and operational reports.
- Quick product price and on-hand quantity edits, plus full CSV import and a SKU-matched CSV update workflow.
- Email or username sign-in, staff usernames and display names, secure password recovery, and account settings.
- Voice billing in supported browsers, with English, Urdu, and Roman Urdu phrases, inventory matching, and confirmation when details are unclear.
- Grocery units including pieces, dozens, packets, boxes, cartons, kilograms, grams, and liters; store-configured package conversions and fractional quantities.
- Phone-first navigation, touch-friendly billing, a full-screen mobile checkout, and a pinned total and charge action.
- A 241-item Pakistani grocery starter catalog that is added only when requested. Starter items have no guessed prices, costs, or quantities and remain inactive until configured.
- Audit history with CSV/PDF export and role-based access to protected areas.
- Convergence-run QA tools with cycle history, mismatch comparisons, AI explanations, and configurable scheduled reports.
- Responsive layouts for desktop and mobile.

## Product files

Product import and update files use CSV, which can be created or edited in spreadsheet software and saved as CSV. The full import creates products; the update flow matches existing items by SKU, previews changes, and only updates fields supplied in the file. Unmatched SKUs are not created by the update flow. The template contains headers only so it cannot imply store-specific prices or quantities.

## Data and operating limits

Core store records are currently persisted in the browser and synchronized between connected devices. Authentication, audit records, and convergence reporting use the Cloud backend, but core sales and inventory are not yet a durable, store-scoped server-side system of record. Do not treat the current sync model as a substitute for transactional inventory or accounting controls. The administrator must use the existing password or secure email recovery to set their own password; no shared starter password is embedded in the app.

## Development

Requirements: Bun and a modern browser.

```bash
bun install
bun run dev
bun run test
bun run build
```

The E2E suite lives under `e2e/` and its workflow is in `.github/workflows/e2e.yml`. A connected GitHub repository and the CI provisioning token are still required to verify a real Actions run.

## Install and run on localhost

After installing dependencies and keeping the project's existing Cloud configuration, run:

```bash
bun run start:local
```

This creates a production build and serves it at **http://localhost:4173**. Open **http://localhost:4173/welcome** in Chrome or Edge and select **Install App**. If the browser does not show its install prompt, use its menu's **Install app** / **Add to Home screen** option when available. Installation eligibility is controlled by the browser; the app never claims success without an installed-app signal.

- This installs the web app, not an APK or EXE, and does not bundle a background localhost server. Keep the command running for online use. Stop it with Ctrl+C; restart with the same command and address.
- Local production builds retain the existing guarded offline support. Visit the pages you need while the server is running first. Sign-in, licence renewal checks, synchronization and other Cloud requests still require internet when applicable.
- `bun run dev` remains a development server: manifest-based home-screen support may be available, but its offline worker is deliberately disabled to avoid stale development screens. The Lovable embedded preview also never registers an app-shell worker.
- A phone's `localhost` is the phone itself. Opening `http://<computer-IP>:4173` on a phone is not a secure installation origin; use a trusted HTTPS deployment or trusted HTTPS local hosting instead. This command intentionally binds to the local computer only.
- Browser records belong to each origin. The published site, `localhost`, `127.0.0.1`, and different ports have separate records. Keep the same address and port; use **Backup & Restore** for supported store records when moving devices or addresses. Installing does not transfer records or remove existing sign-in and store-licence rules.

## Professional-readiness priorities

### P0 — before real multi-device store use

1. Make sales, products, customers, and inventory durable and store-scoped on the server.
2. Make checkout, payments, stock deductions, and returns one validated transaction; current client workflows can write related records separately, do not recheck stock at commit, and have known credit/return accounting gaps.
3. Enforce store isolation and authorization on database reads/writes and realtime channels; browser-local storage and a shared sync channel are not security boundaries.
4. Verify fractional weighed-goods checkout against an isolated test store; fractional stock and voice-driven sale quantities are now supported, but live business records cannot be safely mutated during QA.

### P1 — dependable daily operations

5. Add acknowledged sync, visible retries, and reliable conflict resolution so devices cannot silently diverge.
6. Require customer verification for the public loyalty/receipt portal and serve its data centrally.
7. Reconcile reports with payment status, split tenders, discounts, taxes, and returns, and keep them fresh as records change.
8. Gate settings by role and ensure audit events are durably recorded and verified.

### P2 — release confidence

9. Add accessibility coverage for checkout controls and test critical workflows with assistive technology.
10. Run and inspect the full E2E suite in GitHub Actions; the project connection and CI token are not configured yet.
11. Configure a verified sender domain before enabling scheduled reports for the QA team.

The detailed task list and evidence references are maintained in [`roadmap.md`](roadmap.md).