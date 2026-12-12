- CI-only backend functions (provision-e2e-user, ingest-convergence-run) are gated by the shared E2E_PROVISION_TOKEN header, compared in constant time; why: CI needs repeatable access without a human-created account.
- Convergence runs live in convergence_runs/cycles/explanations, readable by admins only and written only by functions using the service role; why: test data must not be editable from the browser.
- CI convergence uploads use the latest attempt's measured row counts and require a confirmed test outcome before synthesizing passing cycles; why: missing artifacts and successful retries must not produce misleading history.
- Product CSV updates use one pure parser/planner for validation and SKU matching; why: the preview and saved changes must follow identical rules.
- Voice billing and unit conversions use pure, tested parsers; why: spoken quantities, package rates, stock deductions, and totals must share one deterministic calculation path.
- Phone navigation derives available destinations from the existing role-access menu; why: mobile shortcuts must not create a second permissions system.
- Username sign-in resolves a profile to an auth session only inside an Edge Function; why: staff email addresses and account credentials must never be exposed to anonymous browser queries.
- Manual sales use a pure validated order builder and do not mutate inventory; history deletion removes only the order with a sync tombstone, not payments, stock, or loyalty, because historical record edits are not refunds or physical stock movements.

- Purchase tax and both profit views share pure tested calculations; historical sales retain checkout-time purchase prices, and missing costs stay explicitly unavailable rather than being replaced by current catalog prices, because price edits must not rewrite past profit.
- Product names in other languages live in `Product.translations` and are snapshotted onto order items; display always falls back to the primary name, and receipts print in one language only, because a thermal line must never print blank or mixed.
- Budget, gram, Man/Pao/Chhatak and pack quantities are computed in `unitConversions.ts`/`voiceBilling.ts` with stock kept in the product's base unit, because wholesale and retail sales must deduct from one stock pool.
- Manual sale quantities ("130 gm", "2 dozen", "Rs 100") are parsed by the pure tested `manualQuantityParser.ts` on top of `unitConversions.ts`; why: manual, voice and POS entry must compute identical totals.

- POS invoice quantity and amount edits use the shared manual quantity parser and reject invalid or over-stock drafts before checkout, because voice, typed units and budget amounts must preserve identical totals.
- Receivable settlement, FIFO allocations and ledger/report calculations live in pure tested helpers; collection receipts are append-only and separate from sales revenue, because subsequent payments must not count as new sales.
- Financial order archives retain debts and payment evidence after sales-history deletion without restoring the history or changing stock, because deleting a historical entry is not debt cancellation.
- Receivable records follow the existing offline local-storage and realtime synchronization model; payment method selection records confirmed receipts only, because naming a wallet or card is not a payment-provider integration.

- Multi-store platform: Super Admin is `platform_admins` (not an app_role) and every store write goes through the `super-admin` Edge Function after an `is_platform_admin` check; why: store admins keep the existing admin role without gaining platform control.
- Store business records stay in device local storage; Cloud holds only store branding, logins, licence status and subscription payments; why: client data stays on the client's device and Cloud cost stays flat.
- Licence locking uses the pure tested `storeLicense.ts` (Forever never payment-locks, grace days, clock-rollback and 5-day offline limits); why: lock decisions must be identical online, offline and in Super Admin.
- Allotted branding is cached by `storeBrand.ts` and mirrored into store settings so every printout reads one source; why: receipts must print the right brand offline.
- Pack labels live on Product.barcodePacks and use barcodeLabels.ts for checksums, quantities and scan resolution; why: backups, stock and scanning must agree.
- Voice and manual candidate selection share matchBillingProducts; why: generic or misheard names must not silently choose a variety.
- Sale-only rates use repriceSaleItem and names use buildProductNames; why: billing edits must not rewrite catalog rates or drop other languages.
- Barcode printing is on-demand via react-to-print; why: generating codes must never print or deduct stock.
- Sticker QR codes carry plain text with an "EAN:" line that scannedCode() maps back to the barcode; why: any customer phone reads it without an app while the POS still bills the EAN.
