# QA convergence runs, AI explanations, and CI test account

Right now, convergence results only exist as downloadable files from each CI run. This plan stores them in the app so QA can browse them, filter them, and ask AI to explain them.

## What you'll get

1. **Convergence Runs page** (admins only, in the Admin Panel area)
   - A list of every chaos/convergence run: when it ran, branch/commit, how many cycles, pass/fail, and a link to that run's summary.html.
   - Filters: date range (Today / Last 7 days / Last 30 days / Custom) and status (All / Passed / Failed). Your filter choices are remembered.
   - Open a run to see each cycle's expected vs actual row counts, with diverging cycles highlighted.
2. **"Explain with AI" button** on each run
   - Sends the run's cycle counts, divergences and timeline excerpts to AI and shows a plain-language explanation: what diverged, in which cycle, likely causes (for example reconnect timing, conflict window, missed deletion), and what to check next.
   - Explanations are saved with the run, so reopening it doesn't cost credits again. A "Regenerate" option is available.
3. **Secure CI test account**
   - A dedicated test admin account (separate from ajmallack@gmail.com) that CI creates or resets on its own before each run, with a fresh random password every time.
   - This is protected by a secret token stored in GitHub and in the backend. Without it, nobody can create the account.
   - CI also uploads each run's results to the app automatically, using the same token.

## Technical details

- **Database** (one migration, with GRANTs and RLS):
  - `convergence_runs` (id, created_at, run_label, branch, commit_sha, ci_run_url, summary_html_url, status pass|fail, total_cycles, failed_cycles, raw jsonb).
  - `convergence_cycles` (run_id, cycle, expected, actual, diverged bool, events jsonb).
  - `convergence_explanations` (run_id, model, content, created_at).
  - SELECT is allowed only through `has_role(auth.uid(),'admin')`. Writes are made only by edge functions with the service role.
- **Edge functions** (all validate input with Zod and return CORS headers):
  - `provision-e2e-user`: requires the `x-e2e-token` header to match the `E2E_PROVISION_TOKEN` secret, compared in constant time. It upserts `e2e-admin@ci.local`, sets a random password, assigns the `admin` role, and returns credentials once. It refuses all other emails.
  - `ingest-convergence-run`: uses the same token. It accepts a failure-summary.json / cycle-events.json payload and writes the run and its cycles.
  - `explain-convergence-run`: verifies the caller's JWT and admin role, loads the run, and streams an explanation from the AI Gateway (`openai/gpt-6-astra`, Responses API) before saving it. It handles 402/429 with clear messages.
- **CI**: add a step to `.github/workflows/e2e.yml` that calls provision, then writes `E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD` for the tests. After the tests, a `scripts/upload-convergence.mjs` step posts results, including the artifact URL as `summary_html_url`.
- **Frontend**: a new `/admin/convergence` route gated to admins, a list with filters persisted in localStorage, a run detail drawer with a cycle table, and the explanation panel.
- **Admin Panel visibility**: the sidebar link stays limited to ajmallack@gmail.com, but the route also accepts the CI test admin so E2E can open it.
- **Secrets needed**: `E2E_PROVISION_TOKEN` (I'll generate it). You add the same value to GitHub repo secrets. Lovable AI gets enabled for the explanations.
- **Tests**: unit tests for the filters, plus an E2E spec that provisions, ingests a forced-divergence run, filters to "Failed", and opens the explanation.
- Add `roadmap.md` to track these and the earlier open items (real GitHub Actions run, which waits on the GitHub connection).
