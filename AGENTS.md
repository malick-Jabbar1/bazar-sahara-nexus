- CI-only backend functions (provision-e2e-user, ingest-convergence-run) are gated by the shared E2E_PROVISION_TOKEN header, compared in constant time; why: CI needs repeatable access without a human-created account.
- Convergence runs live in convergence_runs/cycles/explanations, readable by admins only and written only by functions using the service role; why: test data must not be editable from the browser.
- CI convergence uploads use the latest attempt's measured row counts and require a confirmed test outcome before synthesizing passing cycles; why: missing artifacts and successful retries must not produce misleading history.
- Product CSV updates use one pure parser/planner for validation and SKU matching; why: the preview and saved changes must follow identical rules.
- Voice billing and unit conversions use pure, tested parsers; why: spoken quantities, package rates, stock deductions, and totals must share one deterministic calculation path.
- Phone navigation derives available destinations from the existing role-access menu; why: mobile shortcuts must not create a second permissions system.
- Username sign-in resolves a profile to an auth session only inside an Edge Function; why: staff email addresses and account credentials must never be exposed to anonymous browser queries.
- Manual sales use a pure validated order builder and do not mutate inventory; history deletion removes only the order with a sync tombstone, not payments, stock, or loyalty, because historical record edits are not refunds or physical stock movements.

- Purchase tax and both profit views share pure tested calculations; historical sales retain checkout-time purchase prices, and missing costs stay explicitly unavailable rather than being replaced by current catalog prices, because price edits must not rewrite past profit.
