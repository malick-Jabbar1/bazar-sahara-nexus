# Karyana POS Conversion and Readiness Review

## What this will deliver
- A prioritized, evidence-based review of professional-readiness gaps, separating current blockers from future improvements.
- Make the app’s product experience grocery-first: add a curated Pakistani karyana catalog, replace the garment-seeding action, and align relevant product copy with grocery inventory.
- Keep general POS capabilities that fit a karyana store, including checkout, customers, suppliers, stock, purchases, returns, expenses, reports, and staff roles.
- Add fast price/quantity editing and a CSV mode that updates only populated fields for existing SKUs; keep full product imports for new goods.
- Avoid guessed prices or opening quantities, automatic seeding, overwriting existing products, and deleting any existing catalog records.
- Add regression tests for repeatable catalog loading and safe partial updates.

## Scope boundaries
- Search found no active clinic-specific labels or USG/consultation workflows in the current source; the current app is already a generic POS with a garment starter catalog. Conversion therefore centers on making grocery inventory primary, not removing compatible POS features.
- “All karyana items” is not finite; include a broad starter selection of common Pakistani pantry, produce, dairy, snacks, beverages, cleaning, and personal-care goods. Store-specific items remain addable by form or CSV.
- Preserve local-first storage and the current visual system. No backend migration, data deletion, guessed business prices, or user-facing payment gateway is included.

## Technical approach
- Extend the existing product seed utility with deterministic SKUs and an on-demand grocery catalog.
- Add SKU-based partial CSV updates with a preview, validation, audit logging, and device sync.
- Add row-level quick editing for price and on-hand quantity, with validation and persistence.
- Update the product page’s starter-catalog action and related copy, then test core inventory behavior.
