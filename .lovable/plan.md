# Karyana Catalog and App Readiness Review

## What this will deliver
- A prioritized, evidence-based review of the app’s professional-readiness gaps, separating current blockers from product improvements.
- An opt-in starter catalog of common Pakistani karyana goods, grouped by aisle/category and assigned stable SKUs. It will never seed automatically or overwrite existing products.
- No guessed prices or opening quantities: catalog entries start at zero until the store supplies its own figures.
- A faster product workflow for editing price and quantity, plus a CSV mode that updates only supplied fields for matching SKUs. New products remain available through the existing full import flow.
- Regression coverage for catalog idempotency and safe, partial CSV updates.

## Assumptions and boundaries
- Keep the existing clinic workflows intact while adding karyana as a separate catalog; convert the whole app only if requested.
- Preserve the existing local-first data model and visual design. No backend migration or data deletion is part of this change.
- “All karyana items” is not a finite list, so the starter catalog will cover common grocery, pantry, chilled, snack, household, and personal-care stock; the existing add/import controls remain available for local products.

## Technical approach
- Extend the existing product seeding utility with a deterministic, opt-in Karyana catalog.
- Add focused product quick-edit and SKU-based partial-update behavior, with validation, preview, audit logging, and device sync.
- Add tests beside the existing product utilities and report any limitations that cannot be verified in this environment.
