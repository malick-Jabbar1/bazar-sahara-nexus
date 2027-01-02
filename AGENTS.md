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
- Urdu numbers and spelling aliases normalize in voiceBilling.ts for both voice and manual matching; explicit brands use the shared conservative matcher, because unknown brands and generic varieties must never be silently selected.
- Sale-only rates use repriceSaleItem and names use buildProductNames; why: billing edits must not rewrite catalog rates or drop other languages.
- Barcode printing is on-demand via react-to-print; why: generating codes must never print or deduct stock.
- Sticker QR codes carry plain text with an "EAN:" line that scannedCode() maps back to the barcode; why: any customer phone reads it without an app while the POS still bills the EAN.
- Supplier accounting uses immutable entries in supplierPayables.ts and supplierPayableStorage.ts with recomputed FIFO balances; why: payments, credits and reversals must preserve evidence without mutating sales or stock.
- Received purchases go through purchaseReceipt.ts for idempotent stock and supplier-bill posting with local rollback; why: repeated receive actions must not double inventory or debt.
- Quick product drafts are row-local and catalog rendering is bounded; why: typing must not rerender the entire product catalog.
- Reports use reportFilters.ts for customer keys, proportional supplier item totals and signed period supplier movements; supplier sales are labelled current-catalog attribution because historical lines lack supplier snapshots.
- Report searches, parties, dates and tabs stay in URL parameters and useReportData refreshes on accounting/sync events; balances retain earlier financial history while exports follow visible filters.
- Platform name, slogan, support contacts and payment numbers live in `src/lib/platform.ts`; store printouts keep using the store brand; why: platform branding and each store's own brand must stay separate.

- Dashboard headers read useStoreBrand while sidebar titles read PLATFORM_APP/PLATFORM_SUPPORT; why: store identity must not replace platform branding or leak to other stores.
- Dashboard period filters use dashboardRevenue.ts and reuse ReportDates for explicit ranges; why: preset local-calendar boundaries and custom-report semantics stay testable without changing report revenue eligibility.

- Supplier removal preserves ledger, purchase and expense history by requiring inactivity; history-free deletion unassigns products with rollback on failed writes, because removal must not erase debts or change inventory.
- Store business storage uses storeDeviceStorage after StoreWorkspaceGate selects an authenticated store; realtime joins private pos-sync:<storeId> channels and rejects mismatched payloads, because switching stores must never reuse another store's records.
- Camera Pack Counter uses local pixel analysis and pure packCounter calculations; the cashier must confirm suggestions and sales revalidates current stock and pack sizes, because a photo must never charge a customer automatically.

- Software marketplace purchases snapshot price and terms; installers stay private and only the buyer of an approved unexpired purchase receives short-lived links through the authenticated marketplace function, because browser checks and payment references alone cannot authorize a paid download.
- Shared ShareActions keeps platform symbols, previews and explicit sending consistent; sharing must not post financial entries or host private records.
- Product voice drafts and Retail/Wholesale presets use pure tested helpers; translations preserve primary names and mode changes never rewrite existing cart lines or catalog rates.
- Business Type units come only from `businessTypes.ts`; saved units stay.
