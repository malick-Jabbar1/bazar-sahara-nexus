# Roadmap

## Manual sales and history actions
- [x] Add manual sale entry with editable items, quantities, prices, date and payment method
- [x] Add confirmed deletion under desktop and mobile sales history actions
- [x] Test manual totals, persistence, and history deletion end-to-end

## MJ Traders upgrade
- [x] Update app, sign-in, dashboard, and receipts to MJ Traders / Powered by Pioneer Digital Solutions
- [x] Add voice billing with English, Urdu/Roman Urdu recognition, inventory matching, cart commands, and tested totals
- [x] Add grocery units, fractional quantities, and configurable package conversions
- [x] Make the app phone-first with bottom navigation, compact headers, full-screen checkout, and touch-friendly controls
- [x] Add secure username/email sign-in, staff profile fields, password recovery, account settings, and a first-login password change
- [ ] Set the Admin account’s initial password through verified password recovery; a shared starter password was intentionally not embedded or assigned
- [ ] Review older service-style products in existing store records; keep them unchanged until the owner approves reclassification

- [x] Remove duplicate sidebar on Employees and Inventory Alerts
- [x] Convergence runs storage + Convergence Runs page with date/status filters
- [x] AI explanation of a run's divergences
- [x] AI comparison with past runs (recurring patterns)
- [x] Pass-rate and divergence charts
- [x] CSV export of filtered run history
- [x] Ask-about-history AI Q&A with run links
- [x] Cycle number + divergence status filters
- [x] AI recurring patterns across selected runs
- [x] Side-by-side run comparison
- [x] Scheduled email reports (hourly check, daily/weekly send)
- [ ] Secure CI test-account provisioning + run upload (built; blocked: E2E_PROVISION_TOKEN not saved yet)
- [ ] Real GitHub Actions run + artifact check (blocked: project not connected to GitHub)
- [ ] Finish chaos summary cycle-selector + annotation verification (cycle 2 failure reproduced; artifacts cleared by restart; needs a fresh authenticated E2E run to verify selector, failure summary, and annotations)
- [x] Harden CI result upload and provisioning responses, with regression tests
- [ ] Enable QA-team report delivery (blocked: sender domain required; default sender is limited to the email service account owner)
- [ ] Publish (waiting on user to click Publish)
- [x] Deliver evidence-based professional-readiness gap review
- [x] Add opt-in Pakistani karyana starter catalog without guessed prices or quantities
- [x] Add quick price/quantity editing and safe partial CSV updates with regression tests
- [x] Convert clinic-specific screens and business defaults to a karyana-store POS while preserving general inventory, sales, and admin capabilities
- [x] Replace remaining clinic-specific checkout labels with grocery-store customer terminology

## Readiness gaps (prioritized, not implemented)

### P0 — resolve before real multi-device store use
- [ ] Move sales, products, customers, and inventory to a durable store-scoped system of record; local browser storage currently remains the main business-data store (`src/lib/storage.ts`, `src/lib/realtimeSync.ts`).
- [ ] Make checkout and returns atomic and server-validated; stock is not rechecked at checkout, related records are written separately, credit orders are marked paid, and return limits/refund allocations can be inaccurate (`src/components/sales/CreateSaleForm.tsx`, `src/components/returns/CreateReturnForm.tsx`).
- [ ] Enforce store/user isolation on every read, write, and realtime channel; shared sync and browser-local records are not a secure tenant boundary (`src/lib/realtimeSync.ts`, `src/lib/storage.ts`, `src/hooks/useAuth.ts`).
- [x] Support fractional stock and sale quantities for goods sold by weight or volume, with store-configured package conversions (`src/lib/unitConversions.ts`, `src/components/sales/VoiceBillingPanel.tsx`).

### P1 — required for dependable operations
- [ ] Add durable sync acknowledgements, retry visibility, and conflict resolution that cannot leave devices divergent (`src/lib/realtimeSync.ts`, `src/lib/storage.ts`).
- [ ] Protect the customer portal with customer verification and centrally stored customer data (`src/pages/CustomerPortal.tsx`).
- [ ] Reconcile reports against paid tenders, discounts, taxes, and returns, and refresh them when data changes (`src/components/reports/SalesReports.tsx`).
- [ ] Enforce role checks for settings and verify audit writes rather than treating browser-side logging as guaranteed (`src/App.tsx`, `src/lib/auditLog.ts`).

### P2 — quality and release confidence
- [ ] Add accessible names to checkout quantity controls and verify the full checkout flow with assistive technology (`src/components/sales/CreateSaleForm.tsx`).
- [ ] Run the complete E2E suite and verify convergence artifacts in a real GitHub Actions run; still blocked on GitHub connection and the CI provisioning token.
- [ ] Enable QA-team scheduled email delivery after a verified sender domain is configured.
- [x] Confirm signed-in access to Products and visibility of catalog, import, and update actions without changing store records.
- [ ] Verify a product import/edit against an isolated test store; the current shared sync model makes mutating a live store during QA unsafe.

## Purchase tax and dual profit views
- [x] Add optional purchase-order tax defaulting to zero with validated totals
- [x] Rename product prices and add purchase-price quick editing plus live margin
- [x] Add Products pricing/margins and Reports profit/loss views with honest cost coverage
- [x] Verify calculations and signed-in desktop/mobile flows

## Multilingual & wholesale billing (done)
- [x] Product language dropdown (English/Urdu/Arabic/Persian) on Products, POS and receipt
- [x] Single-language compact thermal receipt (58/80 mm)
- [x] Man/Pao/Chhatak and pack-size units, wholesale rate helper
- [x] Budget (Rs amount) and gram voice billing; multi-item voice sentences

## Voice invoice and Receivable Amount
- [x] Accept product names one by one in voice billing and preserve all selected items
- [x] POS invoice table with editable Qty/Unit and Amount, two-way calculations and mobile scrolling
- [x] Partial payments in POS and Manual Sale with customer-linked receivables
- [x] Receivable Amount sidebar/page, ledger, multi-method collections, voucher/WhatsApp and filters
- [x] Show paid/due amounts in receipts, sales history and collection reports
- [x] Test calculations and authenticated complete flows

## Super Admin platform
- [x] Client stores with allotted branding, colours, logo, terms and module switches
- [x] Allotted usernames, private password resets and extra staff logins; readable issued passwords removed
- [x] Monthly / Yearly / Forever plans, block/unblock, auto-lock after grace, offline and clock-rollback checks, lock screen
- [x] Subscription payment ledger that extends renewal and unblocks; WhatsApp renewal reminders
- [x] Device backup download / WhatsApp share / restore
- [x] Premium A4 branded invoice beside thermal receipts
- [x] Platform WhatsApp number on lock screen
- [x] Payment account details on lock screen and renewal reminders (JazzCash 0300-7955184)
- [ ] "Open store as admin" support switch (not built: a sign-in-as-another-user feature needs separate design)

## Barcode and cashier improvements
- [x] Dedicated Generate Barcode sidebar page with EAN-13 pack labels and on-demand batch print
- [x] Pack barcode scan-to-cart and continuous mobile camera scanning
- [x] Universal multilingual fuzzy matching and candidate selection in voice and manual sale
- [x] Editable POS sale rates and language-adaptive product names
- [x] Regression tests and signed-in desktop/mobile checks

Camera decoding checked with a simulated camera; physical phone, flashlight and printer output still require device testing.

## Barcode scanning and sticker sheet
- [x] Reliable camera scanning of printed EAN-13 stickers
- [x] Optional Mfg / Exp dates on stickers
- [x] A4 sheet printing with maximum stickers per page
- [x] Customer phone scanning (QR with product details) and GS1 company prefix option

## Quick editing, layout and supplier payables
- [x] Isolate quick-edit drafts, cache row lookups, and verify large-catalog editing
- [x] Make product deletion visible, confirmed, persisted and synchronized
- [x] Add desktop sidebar minimize/maximize and fluid content layout
- [x] Add supplier invoices, payments, credits, reversals, FIFO balances and ledger
- [x] Integrate received purchases, supplier balances, printing, sharing, backup and sync
- [x] Run regression tests and isolated signed-in desktop/mobile checks

Supplier/payable verification: 356 tests passed; isolated signed-in desktop/phone checks covered 1,000-product quick edits, deletion, sidebar widths, received stock/bill, payments, reversals, credits, reload, CSV, WhatsApp links and print documents. Physical printer output and real multi-device network delivery were not checked. Older received purchases require the owner to confirm actual bill/payment history before posting; no historical unpaid amounts were assumed.

## Searchable customer and supplier reports
- [x] Add supplier report with period totals, balances, history, charts and CSV
- [x] Add customer search, order detail, receivable balances and statement export
- [x] Add supplier filters in sales and inventory with consistent filtered totals/exports
- [x] Verify report calculations and signed-in desktop/phone flows

Report verification: all 371 regression tests passed. Isolated signed-in desktop/phone checks verified supplier balances/history, date validation, customer retained debt/statement, combined item-only sales filters, inventory CSV, reload persistence and local ledger refresh. Supplier sales attribution uses current catalog assignments; historical source suppliers are unavailable.

## Urdu voice billing compatibility
- [x] Extend Urdu numbers, fractions, spelling variants and branded product recognition without replacing existing methods
- [x] Test requested phrases, mixed lists, ambiguity, units, prices and existing billing rules
- [x] Verify typed and simulated speech entry on desktop and phone; real microphone capture needs device testing

Verification: 421 tests passed, including 50 new Urdu cases. Signed-in isolated invoice checks passed for the six-item sentence, oil selection, repeated-product accumulation, stock rejection, simulated final speech, pause and phone entry. Actual microphone transcription and physical printer output were not tested; no live sales or catalog records were changed.

## Sidebar and Samadia dashboard branding
- [x] Replace dashboard MJ Traders title with the active store identity and requested Samadia spelling
- [x] Put glossy Imperial Gold Pioneer Business Empire first in the sidebar
- [x] Pair the uploaded emblem with Pioneer Digital Solutions in the second row
- [x] Verify expanded/collapsed desktop sidebar and phone layout

## Dashboard revenue filters and support shortcut
- [x] Add Advanced Reports-style date controls under Record Sale with requested presets
- [x] Update revenue and order count for the selected period; preserve unrelated dashboard statistics
- [x] Add Contact Us beside Refresh and verify desktop/phone navigation and date totals

## Supplier removal
- [x] Ensure confirmed deletion persists and safely unassigns products without changing stock
- [x] Offer Mark Inactive while preserving supplier financial and purchase history
- [x] Verify removal, failure handling and desktop/phone actions

## PBE full platform staged delivery
- [x] Bright premium public homepage with labelled illustrative workflow and mobile navigation
- [x] Public PKR/USD plans and secure Super Admin pricing controls; USD awaits owner-configured price or exchange rate
- [x] Verified-account store onboarding and manual independently verified payment approval; tested with a temporary simulated payment, now removed
- [x] Remove readable issued passwords without changing existing login passwords
- [x] Store-scoped device records and private authorized sync; owner assignment for legacy records
- [x] Genuine home-screen installation metadata and platform-specific instructions
- [x] Regression tests and desktop/phone browser verification
- [x] Two-browser private synchronization with valid customer records, rejected cross-store messages, unauthorized-channel refusal and scoped role visibility; temporary test store removed
- [ ] Live payments and real phone offline/installation checks (requires published app and owner verification)
- [ ] Confirm international prices/exchange rate, published legal terms and any subscription promotions with the owner before enabling them

## App-wide mobile readability and gold fields
- [x] Enlarge phone typography and touch controls throughout the app, including dialogs and reports
- [x] Apply deep midnight navy fields with readable gold text and metallic accents, without changing printed documents
- [x] Add visible public website shortcuts and improve landing-page text readability
- [x] Verify mobile/desktop navigation, form styling and billing presentation

Verification: 454 regression tests passed. Signed-in phone checks covered Sales, Products, Customers, Suppliers, Reports and Settings, mobile invoice quantity edits, and website/dashboard navigation; desktop appearance was checked. Real phone viewing remains an owner device check.

## Compact mobile sales and Camera Pack Counter
- [x] Compact selected-item rows and make Qty/Unit half-width on phones
- [x] Select and delete several catalog products with confirmation and honest failure reporting
- [x] Add Camera Pack Counter sidebar page: on-device photo suggestions, correction, pack price and confirmed bill transfer
- [x] Verify counting/calculation rules and phone workflows

Verification: 465 tests passed. Temporary-store browser checks covered six separate photographed packs, manual correction, confirmation reset, confirmed bill transfer without checkout, half-width phone quantity, deletion cancellation and persistence, and the desktop sidebar. Temporary test store removed. Actual phone camera capture and difficult real packaging need owner device checks; suggestions never replace cashier confirmation.

## Sales sharing and owner-managed software marketplace
- [x] Add sale Actions sharing for WhatsApp, Telegram and Imo with preview/copy fallback
- [x] Public software marketplace linked from the homepage; owner adds required products and prices
- [x] Super Admin private installer uploads, manual wallet verification and revocation
- [x] Authenticated paid downloads with expiry and private buyer history
- [x] Verify access rules, sharing and desktop/phone workflows
- [ ] Real installer files, software-specific licence enforcement and live payment/device checks (owner supplied)

Verification: 471 regression tests passed. Public desktop/phone checks, sale sharing previews and encoded links, private test upload, pending/approved/revoked download flow, independent buyer privacy and ordinary-store-admin denials passed. Temporary software, file, store and permissions removed. Actual Imo share-menu availability, real payments and each supplied installer require owner/device checks.

## Verified stack and truck counting
- [x] Add grid, complete truck-block and irregular layer calculations with honest camera limits
- [x] Require fresh confirmation and revalidate stack breakdown at bill transfer
- [x] Test owner examples (24, 62 and 15), invalid inputs, stock limits and phone layout

Verification: 480 tests passed. Temporary-account phone/desktop checks verified all three totals, a reference truck photo without hidden-bag guesses, fresh confirmation after changes, invalid and over-stock counts, and transfer of 62 packs with recomputed breakdown and amount without posting a sale. Temporary store and roles removed. Photos are not saved as invoice evidence; real phone capture and actual warehouse measurements still require operator checks.

## Sharing symbols, voice products and wholesale switch
- [x] Replace Sales sharing labels with accessible WhatsApp, Imo and Telegram symbols
- [x] Share supplier/customer balances, statements, payment vouchers, purchase orders and checkout receipts
- [x] Add reviewed English/Urdu voice product drafts without automatic saves
- [x] Add Retail / Wholesale quantity presets using existing unit calculations without automatic discounts
- [x] Verify arithmetic, drafts, sharing previews and desktop/phone workflows

Verification: 503 tests passed; build OK. Temporary-store desktop/phone checks covered all three platform previews in Sales, Suppliers, Supplier Payables, Receivable Amount, collections, purchase orders, customer reports and receipts; explicit voice saves, missing-category validation, simulated Urdu speech, translation preservation, reload persistence, wholesale pack totals, unchanged lines on mode switch and over-stock rejection passed. Physical microphone transcription and actual WhatsApp/Imo/Telegram delivery require phone testing; no wholesale discount or separate wholesale price was assumed.

## Multi-select supplier removal
- [x] Select several or all listed suppliers and delete them after a confirmation that lists what goes and what stays
- [x] Keep suppliers with bills, payments, purchases or expenses; unassign products without changing stock or prices

Verification: supplier removal tests passed; signed-in desktop/phone check with live sync disconnected removed 2 of 3 test suppliers, kept the billed one and its bill, and survived reload. No supplier records are built into the app; listed suppliers exist only on the owner's devices.

## Landing skyline and integrated brand title
- [x] Make illuminated buildings clearer and remove the separate upper-text panel
- [x] Add prominent glossy neon-gradient Pioneer Business Empire above the existing tagline
- [x] Verify light/dark desktop and phone appearance

## Business Type and related units
- [x] Business Type on store requests and stores (Register Store, Super Admin, approval)
- [x] Only the chosen business's units in product form, manual sale, sale shortcuts, product import/update and voice product drafts
- [x] New units (pound, ml, foot, yard, plate, serving, cup, bottle, strip, tablet, capsule, pair, set, bundle, roll) with exact conversions only
- [ ] Owner to set each existing store's Business Type in Super Admin (all start as Karyana / Grocery)

Verification: 519 tests passed; signed-in desktop/phone check showed Karyana and Garments unit lists and the Super Admin selector. Not exercised: submitting a real store request, saving a type change on a real store, approval copying the type.

## Business-specific Starter Product Picker
- [x] Add opt-in suggestions for all eight business types with owner-entered prices and stock
- [x] Prevent duplicate items and preserve existing records with a checked single save
- [x] Verify validation, persistence and desktop/phone workflows

Verification: 533 regression tests passed. Isolated signed-in desktop/phone checks verified Garments-only suggestions, required real values, cancel/reset, exact saved prices and stock, duplicate prevention, reload persistence and storage-failure retry. Test products stayed in temporary browser storage with sync blocked; no live store records were changed. Suggested names/categories are starting examples, not the owner's actual catalog.

## Hold / Park Bill and Shift Close
- [x] Hold, resume and discard bills in New Sale with stock rechecked on resume
- [x] Shift Close screen: opening cash, live expected cash, cash in/out, counted cash with Short / Over, saved reports with print and share
- [x] Tests for the cash rules and a signed-in desktop/phone check

Verification: signed-in desktop/phone check in a private test browser with sync blocked held a bill, served another customer, resumed after reload, discarded with confirmation, and closed a shift (1000 opening, 660.80 + 118 cash sales, 50 cash expense, 500 taken out, counted 1200 = Short 28.80 with required reason; report survived reload). Not exercised: printing on a real printer, the expense entered through the Expenses form (a paid cash expense record was placed directly), cash refunds and supplier cash payments on screen (covered by tests only). Shift totals include records synced from other devices of the same store.

## Super Admin Promotions and Delete Store
- [x] Promotions tab in Super Admin: text, image, uploaded video or YouTube link, button, schedule, priority, pause
- [x] Targeting: all stores, chosen stores, Business Type or plan
- [x] Dashboard promotion card: play on tap, cached for offline, "Don't show again"; never on New Sale or receipts
- [x] Delete Store in Super Admin with typed store-name confirmation, keeping payment history
- [x] Tests and signed-in browser check

Verification: 555 tests passed; independent code review clean. Live check with a temporary store and login (since removed): invalid YouTube link refused; image + uploaded video + button promotion targeted at one store appeared on that store's phone Dashboard only, video loaded only after Play, absent on Sales, hidden when paused, dismissed state survived reload; promotion delete removed its files; Delete Store refused a wrong name, removed the store and its login, and kept its payment in Revenue collection. Not exercised: YouTube playback, Business Type / plan / all-stores targeting on a live store, schedule dates on a live store, offline display from cache, view/click counts (not built).

## Per-campaign promotion counts
- [x] Record authorized Dashboard views and action clicks with duplicate protection
- [x] Show lifetime totals and refresh in Super Admin without counting previews
- [x] Verify counting rules, permissions and desktop/phone display

Verification: 559 tests passed; build OK; independent review clean. Live temporary-store check verified one visible Dashboard view, one action click, duplicate retries, new-visit views, preview exclusion, paused and cross-store refusal, private staff reads, preserved counts after editing, and desktop/phone counters. Test stores and promotions removed. Tracking starts at zero, counts displays rather than unique people, excludes offline activity and video plays; real phone/background-tab visibility was not exercised.

## Employee roles and salary record
- [x] More employee roles as job titles, with Other / custom
- [x] Pay type, rate and pay day on each employee
- [x] Monthly salary sheet: base, overtime/bonus, advances, deductions, net, paid, remaining, status
- [x] Give Advance, Pay Salary (full or partial), reversals, automatic Expenses → Salaries
- [x] Payslip print/share and monthly payroll summary; synced across tills and in Backup & Restore
- [x] Signed-in check of the screens

Verification: 578 tests passed; build OK. Signed-in desktop/phone check in a private test browser with sync blocked: added an employee with a custom role, advance 5000 + bonus 1000 − deduction 500 on a 30000 salary, over-payment refused, part payment 10000 → Partial with 15,500 remaining, two Salaries expenses, reversal restored 25,500 and removed its expense, totals survived reload, delete blocked for staff with salary history. Not exercised: printing a payslip on a real printer, sharing, weekly/daily/hourly staff on screen (tests only), syncing between two real tills, carried-forward advances on screen (tests only).

## Direct Epson USB (OTG) receipt printing
- [x] USB Printer button in Print Receipt: choose printer once, print 58/80 mm receipt as a picture, optional cut
- [x] Correct printer help text in Print Receipt and Support
- [x] Tests and on-screen check with a simulated printer

Verification: 12 new tests for the print bytes and printer handling. Desktop/phone check in a private test browser with a simulated Epson printer and a temporary store (since removed): 80 mm job 576 dots wide with cut, 58 mm job 384 dots wide without cut, Urdu customer name drawn correctly, printer remembered after the first choice, unplugged printer explained, no USB button for A4. Not exercised: a real Epson printer on a real Android phone. Only sales receipts have the USB button; payslips, vouchers, Shift Close and barcode stickers still use the print window.

## Localhost app installation
- [x] Add one command to serve the production app on a stable localhost address
- [x] Keep Install App visible with honest localhost, phone and development instructions
- [x] Preserve development/preview worker guards and test local production eligibility
- [x] Check localhost manifest eligibility and installation-help behaviour in the running app

Verification: 3 policy tests passed; build OK. A production copy on localhost:4173 returned no Chromium manifest or installability errors in a normal profile. Desktop/phone checks exercised the prompt, fallback instructions, close action and installed-event state; accepting the prompt alone never claims success. Development/preview caching remains disabled. Not exercised: an actual OS installation, a physical phone, or offline reopening with the local server stopped.

## Uploaded app icon and splash
- [x] Use the first uploaded image for square app, Apple and browser icons, without cropping
- [x] Use the second uploaded image for startup and initial sign-in loading, with no artificial delay
- [x] Include splash artwork in production offline assets and localhost serving
- [x] Check desktop/phone startup, icon sizes and transition into the app

Verification: build OK; desktop/phone browser checks showed the second image during initial loading and normal app startup afterwards. All four icon dimensions and manifest links checked; production precache includes the splash. First image is padded to square without cropping. Not exercised: a physical phone's installed icon or the browser-controlled launch screen, which can require reinstalling an existing app.
