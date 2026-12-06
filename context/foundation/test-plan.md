---
status: draft
created: 2026-11-03
revision: 2
inputs:
  - context/foundation/prd.md
  - context/foundation/roadmap.md
  - context/foundation/tech-stack.md
  - context/foundation/lessons.md
  - context/archive/*/plan.md (50 archived changes)
  - CLAUDE.md
  - git history, last 60 days (src/, supabase/, scripts/; tests, lockfiles, dist excluded)
  - existing test config: vitest.config.ts, supabase/tests/, scripts/smoke.mjs, .github/workflows/ci.yml, .husky/
---

# Test Plan — Dozelia

The strategy for protecting Dozelia, and how far its rollout has got. Every row in §1 describes
behaviour a user would notice, not a file. Code locations are worked out later by `/10x-research`
inside the phase that handles the row.

Rollout loop for every phase in §4: `/10x-new <change-id>` → `/10x-research` → `/10x-plan` →
`/10x-implement` (or `/10x-tdd` when the first red test can be named in one sentence). The last step
of every phase updates §6 Cookbook and the §4 status.

## 1. Risk Map

Scale. **Impact:** H = user loses data or access, or health data is exposed; M = a feature is worse
but has a workaround; L = cosmetic. **Likelihood:** H = area changes weekly or has already
broken; M = touched now and then; L = stable.

| #   | Failure scenario (what the user experiences)                                                                                                                                                                                         | Impact | Likelihood | Source                                                                                                                                                                   | Oracle: behaviour that proves protection                                                                                                                                                                                                                  | Assumption to challenge                                                                                                                                       | Cheapest layer                                              | Status                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| R1  | **(abuse)** A signed-in user edits, deletes, revokes or exports another account's dose, weight, nausea day or share link by swapping an id in a form post.                                                                           | H      | M          | PRD Guardrail 1, Access Control; a new table or endpoint arrives almost every slice; interview Q1 (data leaks are the top fear)                                          | User B posting user A's ids gets a refusal or no-op, and A's rows are unchanged when read back as A. B's export and timeline contain none of A's data.                                                                                                    | "RLS is proven in pgTAP, so the HTTP layer is safe." pgTAP proves the policies, not that each endpoint relies on them or filters by owner.                    | HTTP smoke with two accounts                                | covered: `scripts/smoke-isolation.mjs` (B attacks A's ids on edit, delete, revoke and mass assignment; B's pages and export leak-checked)                                                                                                                                                                                                                                                                                                  |
| R2  | **(abuse)** A public share link shows data after it was revoked, after it expired, after the account was deleted, or shows more than the summary (another user, identifiers, raw rows).                                              | H      | M          | PRD NFR "never shared with third parties without consent"; S-49/S-50/S-51 churn; interview Q1 (data leaks)                                                               | A revoked, expired or tampered token answers 404 with `no-store`. A live token shows only the owner's summary fields. Nothing reaches an anonymous visitor once the account is deleted.                                                                   | "Revoke is covered, so expiry is too." The expiry clause already had a pgTAP canary; the exact boundary (`expires_at = now()`) and each lifetime had no test. | pgTAP for expiry + existing smoke                           | covered: `smoke-isolation.mjs` (revoke, tamper, deletion, no cross-account data) + `summary_share_expiry.test.sql` (boundary per lifetime)                                                                                                                                                                                                                                                                                                 |
| R3  | After a dose is edited, deleted, logged twice or logged for a second drug, the cycle day and today's meal plan or protein target are wrong and stay wrong.                                                                           | H      | H          | PRD Guardrail 2, FR-004; highest churn (dashboard, doses API, cycle/taper); lesson "todayInWarsaw"; interview Q3 (dashboard changed without confidence)                  | Cycle day and plan match the PRD drug rules for the _remaining_ doses after every correction, including across a DST change and at midnight in Warsaw.                                                                                                    | "466 green unit tests mean the rules are pinned." Nobody has checked whether those assertions fail when the rule is changed.                                  | Unit (existing) + mutation testing                          | mostly pinned; gaps in §6.8                                                                                                                                                                                                                                                                                                                                                                                                                |
| R4  | First session breaks in a real browser: sign-up, first dose, meal plan, "dziś nudności" toggle. Or a React island (sign-in/sign-up form, profile form, delete account, copy link) stops working while the server HTML is still fine. | H      | M          | PRD Primary success criterion, US-01; two redesign rounds (M-11, M-12) rewrote these screens; interview Q3 (dashboard), Q4 (nothing clicks through the app in a browser) | In a built app against local Supabase, the user finishes the flow by clicking. The plan appears once a weight is set (profile) and the first dose is saved, the nausea toggle swaps it to the light variant, and the dose is still listed after a reload. | "Smoke passes, so the flow works." Smoke posts forms directly and never runs client JS, hydration or a click.                                                 | Playwright E2E (1–3 specs)                                  | covered: `tests/e2e/first-session.spec.ts`, `share-link.spec.ts` (e2e-first-session)                                                                                                                                                                                                                                                                                                                                                       |
| R5  | The meal plan suggests a meal that breaks the user's dietary exclusion or health opt-out, or appears without the required clinical disclaimer.                                                                                       | H      | L          | FR-006/FR-008, Non-Goals; lesson "Pin required clinical disclaimer wording"                                                                                              | For every exclusion and opt-out combination, no excluded meal shows up, and the disclaimer text is present wherever a plan renders.                                                                                                                       | "A filter test with one exclusion covers all of them."                                                                                                        | Unit (existing) + mutation testing                          | covered (two-exclusion pin)                                                                                                                                                                                                                                                                                                                                                                                                                |
| R6  | A save fails on the server but the user sees success or an empty state (a swallowed error), so they believe a dose, weight or share was saved when it wasn't.                                                                        | M      | M          | Lesson "Log the error of every lookup…"; OWASP A10:2025; API routes have no direct tests; interview Q3 (dashboard load failures)                                         | When the database write fails, the route redirects with an error code, never `success=…`, and the failure is logged with its code.                                                                                                                        | "Every route checks `error`." Nobody has walked each route through a forced failure.                                                                          | Hermetic route-handler tests with a stubbed Supabase client | partly covered: API routes and middleware (route-error-paths); dashboard load failures logged and shown as one alert, no fake empty state (`services/dashboard.ts`, refactor-opportunities); `/weight` and `/profile` load failures logged and shown as one alert instead of an empty history or form (`services/weight-page.ts`, `services/profile-page.ts`, page-load-error-states). Open: forced-failure tests for the remaining routes |
| R7  | Account deletion leaves health data behind.                                                                                                                                                                                          | H      | L          | PRD NFR; archive `account-deletion-cascade-proof`                                                                                                                        | No user-table rows remain after deletion (catalog-driven).                                                                                                                                                                                                | —                                                                                                                                                             | pgTAP + smoke + CI empty-DB check                           | **covered**                                                                                                                                                                                                                                                                                                                                                                                                                                |
| R8  | **(abuse)** Out-of-range or crafted input is accepted (future or absurd dates, negative or extreme weight, duplicate rows past caps), or reaches the CSV export as a spreadsheet formula.                                            | M      | L          | CLAUDE.md "validate input with zod"; lesson "Cap user-created rows…"                                                                                                     | The server rejects out-of-range values with a readable error, whatever the client sends. Exported cells never start with `= + - @`.                                                                                                                       | "Client-side `min`/`max` attributes are validation."                                                                                                          | Unit on zod schemas + one export unit test                  | open: zod range tests, the date floor, CSV formula neutralisation and the share-creation cap, deferred to `input-validation-ranges`                                                                                                                                                                                                                                                                                                        |

Accepted and not tested: a hosted Supabase or Cloudflare outage (this belongs to monitoring and
alerts, not tests). FR-005 reminders, because the feature isn't built yet; add a row when it lands.

## 2. Sources

- **PRD:** Guardrails → R1, R3. Primary success criterion and US-01 → R4. NFR on consent and
  deletion → R2, R7. FR-006/FR-008 → R5.
- **Git churn (60 days):** `src/pages/dashboard.astro` (32 commits), `src/lib/errors.ts` (18),
  `scripts/smoke.mjs` (16), `src/pages/api/doses.ts`, `src/middleware.ts`. Dose and dashboard
  areas → R3, R4. Error mapping → R6. This is a signal about churn, not a defect location.
- **lessons.md:** Warsaw "today" → R3. Disclaimer pin → R5. Logging every lookup → R6. Caps → R8.
  Proving each pgTAP guard fails → §7.
- **Archive:** RLS isolation and deletion cascade proofs exist (R7 is covered). Share link, revoke
  and copy came in the last milestone (R2).
- **Interview (2026-12-03):** Q1 top fear is a data leak → R1, R2. Q2 no past incidents, so
  likelihood rests on churn and roadmap only. Q3 the dashboard page is changed without
  confidence → R3, R4, R6. Q4 the browser gap (React islands untested) → R4. Q5 exclusions in §8.
  Full answers in §8.

## 3. Baseline (updated 2026-12-04)

| Layer              | What exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Runs where                           |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Unit (Vitest 5)    | 34 test files, 485 tests, about 1 s (including the repo-scan and route-handler files below). Pure services in `src/lib/services/*.test.ts`, helpers in `src/lib/*.test.ts`, one component helper.                                                                                                                                                                                                                                                                                                                                                                                                     | `npm test`, CI `ci` job, no hook     |
| Repo-scan (Vitest) | 11 `*.repo.test.ts` files that read source files and enforce UI contracts (colour tokens, copy, shell, hierarchy).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | same                                 |
| DB (pgTAP)         | 8 suites: RLS isolation, deletion cascade, unique and duplicate guards, share link, revoke and expiry boundary.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `npm run test:db`, CI `smoke` job    |
| HTTP smoke         | `scripts/smoke.mjs`, 53 steps on **one** account. Covers auth, dose, nausea, weight, summary, share, revoke and deletion against the production preview. `scripts/smoke-isolation.mjs`, 61 steps on **two** accounts plus anonymous share requests (R1, R2; §6.9). Both refuse non-local Supabase.                                                                                                                                                                                                                                                                                                    | CI `smoke` job                       |
| Browser E2E        | Playwright 1.65.1, Chromium only, no retries (`tests/e2e/`, §6.7). 11 tests: auth gate; first session (sign-up, weight, first dose, plan, nausea toggle, reload, account delete); share link (copy, anonymous view, revoke, 404); copy fallbacks (refused clipboard, no JavaScript); delete-account guard (server HTML and exact `DELETE`); sign-up/sign-in client validation; dose delete and re-date (cycle day, phase, meals); weight entry → protein target. Per-run user plus a fresh user per data spec, all deleted each run; at most 10 Supabase Auth requests per run, enforced in teardown. | `npm run test:e2e`, CI `smoke` job   |
| Route handlers     | `src/test/routes/*.route.test.ts`: hermetic tests with a stubbed Supabase client (`src/test/route-harness.ts`). Dose create/delete, weight delete, sign-out, account delete, middleware                                                                                                                                                                                                                                                                                                                                                                                                               | `npm test`, CI `ci` job, agent hooks |
| Mutation           | Stryker 10.1.1 + Vitest runner on the cycle, doses, protein, mealplan and taper services. Baseline 2026-11-03: 276 mutants, score 74.64 (a fact, not a target).                                                                                                                                                                                                                                                                                                                                                                                                                                       | `npm run test:mutation`, ad hoc      |
| Agent hooks        | per-edit ESLint + `vitest related`; Stop sweep (lint changed files, full unit suite, `astro check`) — added 2026-11-03                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | —                                    |
| Git hooks          | pre-commit: lint-staged (`eslint --fix`, `prettier --write`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | local                                |
| CI                 | `ci`: sync, lint, test, astro check, build. `smoke`: local Supabase, pgTAP, build, preview, smoke, isolation smoke, Playwright E2E (report uploaded on failure), empty-DB check (also after a failed step). Runs on push and PR to master.                                                                                                                                                                                                                                                                                                                                                            | GitHub Actions                       |
| Merge gate         | **advisory only.** Branch protection returns 403 on this plan (private repo, free tier), so a red CI does not block a merge. An upgrade is planned (interview 2026-12-03); then require `ci` and `smoke`.                                                                                                                                                                                                                                                                                                                                                                                             | —                                    |
| Observability      | `observability` enabled in `wrangler.jsonc`. No error reporting service.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Cloudflare                           |

## 4. Rollout Phases

Order: cheap gates first (they speed up every later phase), then the highest open risk by
impact × likelihood, with test infrastructure in the phase that first needs it.

| Phase | Change id (suggested)      | Risk(s) | Delivers                                                                                                                                                                                                                                                                                                                                                                    | Mode                             | Status                                                                                                                    |
| ----- | -------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 1     | `test-quality-gates`       | all     | Agent hooks per §5: per-edit ESLint and `vitest related`, a Stop typecheck and a lint of changed files. Each hook is checked on a deliberately broken file. A CI job is proven red by a broken assertion on a throwaway PR.                                                                                                                                                 | `/10x-implement`                 | done; CI proven red on #28 (closed)                                                                                       |
| 2     | `mutation-domain-rules`    | R3, R5  | Stryker with the Vitest runner, scoped to the cycle, dose, protein, mealplan and taper services. `npm run test:mutation`. Survived mutants triaged one by one (gap, equivalent or not worth pinning). Assertions are added only for gaps, with the oracle taken from the PRD rules.                                                                                         | `/10x-implement` then `/10x-tdd` | done, archived; taper pins wait for clinician-confirmed values, cycle/dose/protein pins deferred                          |
| 3     | `cross-account-http-proof` | R1, R2  | A second account in the smoke flow (or a separate `smoke:isolation` script). B tries every A-owned id on update, delete and revoke, plus A's share id, and checks that A's rows survive. A pgTAP test for share expiry. Verified by temporarily removing one owner filter locally and watching exactly that step fail.                                                      | `/10x-implement`                 | done: `smoke:isolation` (61 steps) + pgTAP expiry suite; a write break must bypass three layers (§6.9); CI green (PR #30) |
| 4     | `route-error-paths`        | R6, R8  | A test seam for API routes (research decides how: `astro:env` and `createClient` must be replaceable under plain Vitest). Hermetic tests that force each Supabase call to fail and assert the redirect is an error, never success. Zod range tests. A CSV-injection unit test.                                                                                              | `/10x-tdd`                       | partly done, archived: seam, dose-save proof, route fixes, §6.6. Deferred: R8 input checks (`input-validation-ranges`)    |
| 5     | `e2e-first-session`        | R4      | Playwright: `webServer` runs build and preview, a setup project signs in once and saves `storageState`, and a guard aborts unless `SUPABASE_URL` is local. A seed spec for the auth gate, then a first-session spec (sign-up, first dose, plan, nausea toggle, reload), then copy and revoke of a share link. A CI step inside the `smoke` job, reusing its local Supabase. | `/10x-implement`                 | done (PR #34)                                                                                                             |
| 6     | `test-cookbook-sync`       | —       | §6 filled from phases 1–5. A short "How we test" section in `CLAUDE.md` (layers, commands, the mutation-testing note). §4 statuses updated.                                                                                                                                                                                                                                 | `/10x-implement`                 | done (e2e-browser-gaps)                                                                                                   |

Phase 5 depends on nothing except phase 1. Order after the 2026-12-03 interview: phase 3 first (data
leaks are the top fear; done, PR #30), then phase 5 (the browser gap, with the dashboard first-session
flow), then the deferred parts of phase 4 (dashboard load failures shown as empty states, R8 input
checks), then phase 6. The deferred phase 2 pins wait for clinician-confirmed values.

## 5. Test Types and Quality Gates

**Types in use.** Unit for pure rules. Repo-scan for UI contracts. pgTAP for database guards and
RLS. HTTP smoke for server flows. Hermetic route-handler tests for error branches (new). Playwright
for client-side behaviour and the first-session flow (new). Stryker for assertion strength on domain
rules (new, ad hoc).

**Not in use, on purpose:** visual or screenshot snapshots, component render tests for shadcn
`ui/`, load testing, tests against hosted Supabase.

Gates by moment. The slower the check, the less often it runs.

| Moment                                            | Check                                                                                                                                             | Why here                                                               | Owner phase |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------- |
| After each agent edit (PostToolUse `Write\|Edit`) | `eslint --quiet <file>` (no `--fix`), then `vitest related <file> --run`. Failures go to stderr with exit 2.                                      | Seconds. Feedback lands on the edit that caused it.                    | 1           |
| Agent Stop                                        | If `stop_hook_active`, exit 0. Otherwise lint and `vitest related` on `git diff` files (catches edits made through Bash), then `npx astro check`. | The whole-project typecheck is too slow per edit and noisy mid-change. | 1           |
| pre-commit                                        | existing lint-staged (unchanged)                                                                                                                  | Catches edits made by hand or outside the agent.                       | —           |
| pre-push                                          | optional: `npm test`                                                                                                                              | 1 s, so it costs nothing to add.                                       | 1           |
| CI `ci` job                                       | lint, unit, astro check, build (existing)                                                                                                         | Neutral ground.                                                        | —           |
| CI `smoke` job                                    | pgTAP, smoke (with the second account), then Playwright                                                                                           | Needs local Supabase, which only exists here.                          | 3, 5        |
| Ad hoc, before merging a domain-logic change      | `npm run test:mutation -- --mutate "<file>:<lines>"`                                                                                              | Minutes. A signal for review, not a gate on every commit.              | 2           |

The merge gate stays advisory until the repo moves to a plan with branch protection. That upgrade
is planned (§8). Then make `ci` and `smoke` required checks on master. Until then, the rule is not
to merge a PR with a red check.

## 6. Cookbook Patterns

### 6.1 Adding a unit test for a pure rule

- Location: next to the module, `src/lib/services/<name>.test.ts`
- Expected values come from the PRD or the business rule, never from running the function.
- Dates: build them with the Warsaw helpers (`todayInWarsaw`), never `new Date()` in UTC.
- Command: `npm test`, or `npx vitest related <file> --run`

### 6.2 Adding a database guard (pgTAP)

- Location: `supabase/tests/database/<rule>.test.sql`. Reference: `rls_isolation.test.sql`.
- Prove the guard fails when only its own rule is weakened (lessons.md).
- Time-dependent rules (expiry): `now()` is constant inside the transaction, so move time by rewriting `created_at` /
  `expires_at` relative to it inside the rolled-back transaction. Never sleep. Reference: `summary_share_expiry.test.sql`.
- Canary for a function: build the weakened version from `pg_get_functiondef` + `replace` and `execute` it, after a
  precondition that the replaced text exists. Reference: `summary_share_link.test.sql`, `summary_share_expiry.test.sql`.
- Command: `npx supabase start`, then `npm run test:db`

### 6.3 Adding a repo-scan contract

- Location: `src/lib/<contract>.repo.test.ts`. Reference: `color-scan.repo.test.ts`.
- Walk the tree, don't list files by hand, so new files are covered. Allow-list entries need a
  reason and an exact count.

### 6.4 Adding a smoke step

- Location: the `steps` array in `scripts/smoke.mjs`. Zero dependencies, no TS imports.
- Run it only against local Supabase, from a worktree whose `.dev.vars` came from
  `npx supabase status -o env`. The guard `scripts/assert-local-supabase.mjs` enforces this: both smoke scripts call
  `assertLocalSupabase` first, and it exits 2 before any request unless `BASE_URL` and every `SUPABASE_URL` in the
  environment and in the cwd's env files (`.dev.vars*`, `.env*`, not `*.example`) are local; a file that sets
  `SUPABASE_URL` twice is refused. It also reads `dist/server/.dev.vars`, the copy `npm run build` makes for the
  preview, so a stale build against a hosted project is refused too. It sees only the script's directory, so build
  and start the preview from the same worktree.
- A step with two accounts belongs in `scripts/smoke-isolation.mjs` (§6.9).

### 6.5 Changing an agent hook

- Scripts: `.claude/hooks/*.sh`, wired in `.claude/settings.json`. Signal to the agent = stderr + exit 2.
- Proof: `scripts/agent-hooks.test.ts` (throwaway git repos, stubbed eslint/vitest/astro). Command: `npm run test:hooks`.
  The Stop hook re-runs it when a hook file changes; CI runs it in the `ci` job.
- Every new case starts red: break the script, watch exactly that case fail, restore.

### 6.6 Route-handler test (forced Supabase failure)

- **Location:** `src/test/routes/<area>.route.test.ts`. Never put it under `src/pages/`: Astro turns every
  `.ts` there into an endpoint. Reference: `src/test/routes/doses.route.test.ts`.
- **Seam:** mock the client modules with factories from `src/test/route-harness.ts`. The real modules are then never
  loaded, so `astro:env/server` is never resolved. No production code changes.

  ```ts
  vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);
  vi.mock("@/lib/supabase-admin", async () => (await import("@/test/route-harness")).supabaseAdminModule); // account routes
  vi.mock("astro:middleware", () => ({ defineMiddleware: (handler: unknown) => handler })); // middleware only
  ```

- **Arrange:** call `stub.reset()` and `vi.restoreAllMocks()` in `beforeEach`. Then force exactly one call to fail with
  `stub.fail(table, operation, { code, message })`. Results are keyed by table and operation (`select`, `insert`,
  `update`, `upsert`, `delete`), so one route can fail its upsert while its delete succeeds. A mutation answers
  one row by default. Use `stub.rows(table, op, [])` for "0 rows". Auth calls are `vi.fn`s on `stub.client.auth`.
- **Two reads of one table:** pass a matcher as the last argument, `stub.fail(table, op, error, match)` /
  `stub.rows(table, op, data, match)`. It gets the chain's recorded filters (`eq`, `gte`, `limit`, `order`, …) and
  picks the calls the result applies to; e.g. `(f) => f.some(([n, v]) => n === "limit" && v === 1)` hits the latest
  dose but not the history. Key on filters, never on call order. Unmatched calls fall back to the table-level result.
  Reference: `src/test/route-harness.test.ts`.
- **Act:** call the exported handler with `routeContext({ url, form, user })`. The default user is signed in;
  pass `user: null` for anonymous.
- **Assert both halves of R6:**
  - `expectErrorRedirect(response, page)`: the redirect target is the page, the `error` code is in `ERROR_MESSAGES`, and
    there is no `success=`.
  - `expectLoggedCode(spyOnConsoleError(), code)`: `console.error` received the forced code.
  - Rule: an update or delete that changes 0 rows is an error, never success.
- **Pages:** `.astro` frontmatter does not run here. To test a page's load step, move it into a `src/lib/services/`
  loader that takes the client and returns a `failed` flag, then drive it with the same stub.
  Reference: `src/lib/services/dashboard.ts` (`loadDashboard` returns per-read `failed` flags; `dashboardVisibility` maps them to sections);
  `src/lib/services/weight-page.ts` (`loadWeightHistory`) and
  `src/lib/services/profile-page.ts` (`loadProfile`, where `PGRST116` is "no row yet", not a failure) return a single `failed` flag.
- **Prove it:** replace the route's error redirect with its success redirect, or delete the `console.error` line. Exactly
  the forced-failure test must go red. Revert.
- **Command:** `npx vitest run src/test/routes` (also part of `npm test`).

### 6.7 E2E spec (Playwright)

- **Location:** `tests/e2e/<flow>.spec.ts`; helpers in `tests/e2e/support/`. Pick the reference by data needs:
  - no account: `seed.spec.ts`, `auth-validation.spec.ts`;
  - reads or creates nothing it must clean up, on the shared run user: `delete-guard.spec.ts`,
    `share-copy-fallbacks.spec.ts`, `share-link.spec.ts` (act only on rows the spec itself created);
  - changes data: its own fresh user, seeded over HTTP: `dose-edit-delete.spec.ts`, `weight-protein.spec.ts`;
  - the user journey itself: `first-session.spec.ts` (signs up through the UI).
- **Users:** the `setup` project signs up one `e2e-run-…@gmail.com` user and saves `playwright/.auth/user.json`;
  `teardown` deletes it and asserts the deletion. A data spec calls `freshUser` / `signUpAndSignIn`, seeds with
  `seedProfileWeight` / `seedDose` (dates from `daysBefore(todayInWarsaw(...))`) and deletes in an asserted
  `afterEach` (`deleteFreshUser`). Never a persistent user: CI's empty-DB check must stay green.
- **Auth budget:** every sign-up and sign-in goes through the helpers (or `recordAuthRequest` before a UI
  submit), which append to `playwright/.auth/auth-requests.log`; teardown fails above `AUTH_REQUEST_CAP` (10) in
  `support/run-user.ts`. A green run makes 9. Raise the cap only deliberately: GoTrue allows 30 per 5 minutes
  and CI's smoke (7) and isolation smoke (≤ 8) share the window. Anonymous `/shared/` visits: 2 per run (limit 30
  per 60 s, shared with the smoke scripts).
- **Guard:** `playwright.config.ts` calls `scripts/assert-local-supabase.mjs` at load (before the build) and
  `global-setup.ts` again after it; both refuse unless `BASE_URL`, every `SUPABASE_URL` in cwd and
  `dist/server/.dev.vars` are local. Run from a worktree whose `.dev.vars` came from `npx supabase status -o env`.
- **Server:** locally `webServer` builds and previews on :4321 (stop anything on that port first); in CI
  (`CI` set) it reuses the `smoke` job's preview. `ASTRO_PREVIEW_BACKGROUND=1` keeps `astro preview` in the
  foreground when an agent runs it.
- **Writing a spec:** locators by role, label or text only (no `data-testid`, no CSS unless nothing
  accessible exists); required wording and formatted dates imported from `src/lib` (`ERROR_MESSAGES`,
  `formatDoseDate`, …); before submitting an island form, wait once with `waitForIslands(page)` instead of
  retrying; no `waitForTimeout`; no retries (`retries: 0`).
- **Browser conditions:** a refused clipboard is an init script that makes `navigator.clipboard.writeText`
  reject; no JavaScript is a context with `javaScriptEnabled: false` (pass the run user's `storageState` and close
  the context in `finally`); a server-HTML check before hydration also runs with JavaScript off.
- **Prove it:** break exactly the protected behaviour (e.g. remove the nausea checkbox's `onchange`), run the spec
  (it rebuilds), watch it fail on that assertion (not a timeout or login race), restore, check the 6 user tables
  are empty. Space runs: each full run spends 9 of the 30 GoTrue requests per 5 minutes.
- **Command:** `npx playwright install chromium` once, then `npm run test:e2e` (or `npx playwright test <file>`);
  the HTML report is in `playwright-report/`, traces in `test-results/` (CI uploads both on failure).

### 6.8 Mutation run and triage

- When: ad hoc, before merging a change to a rule in `src/lib/services/{cycle,doses,protein,mealplan,taper}.ts`. Not in CI, not a hook, no score threshold.
- Command: `npm run test:mutation` (incremental), narrowed with `-- --mutate "src/lib/services/<file>.ts"`; `-- --force` re-runs everything. Use Node 22 (`npx -y node@22 node_modules/.bin/stryker run …` if the default is newer). The full run takes about 10 s.
- Config: `stryker.config.json`. Reports and the incremental file: `reports/mutation/` (gitignored). A failed run can leave `.stryker-tmp/`; it is gitignored and excluded from `tsconfig.json`.
- Triage every `Survived` and `NoCoverage` mutant as **real gap** (a user would get a wrong result), **equivalent** (no input tells it apart) or **not worth pinning** (another layer covers it, or the impact is low), with a one-line reason. Reference: `context/archive/2026-11-03-mutation-domain-rules/triage.md`.
- Add assertions only for real gaps. Take the expected value from the PRD, `protein-rule-sources.md` or the archived rule plan, never from running the function. Prove it with a break: apply the mutant by hand, watch exactly the new test fail, then revert.
- A killed mutant can still hide a gap: check which test killed it. For example, `every → some` in `filterMeals` was killed only by an empty exclusion list.
- Stryker does not mutate number literals. Constants (cycle length, windows, 1.2 g/kg, 50 kg, ladders) need literal assertions, proven by a hand-made break.
- Open gaps (2026-11-03 baseline): `taperScheduleFor`, `parseTaperDrug` and the empty-ladder mutants (pins wait for clinician-confirmed values); `DoseFieldsSchema` (moves to `route-error-paths`); the Wegovy window literal; `todayInWarsaw` time zone (survives on a Warsaw-time machine); the protein citation labels.

### 6.9 Proving cross-account isolation over HTTP

- **Location:** `scripts/smoke-isolation.mjs`. Zero dependencies; its request helpers are a copy of `smoke.mjs`, not
  a shared library. The guard (§6.4) runs before the first request.
- **Shape:** one cookie jar per account (`jarA`, `jarB`); `jar: null` is the anonymous visitor of a share link. Order:
  seed A → capture A's ids from A's own pages → seed B → `attacksOnA` → `leakChecksB` → `shareLifecycle`.
- **Rows:** A has a **target** and a **witness** row per kind (dose, weight, share link). Attacks hit only target
  rows; positive markers in later steps use only witness rows, so one break reddens only its own step.
- **Write step:** B posts A's target id, then the step asserts B's response, then A reads the row back and asserts
  only what that attack could change. The posted values must pass validation (`attack`), or the request never reaches
  the owner filter. Update runs before delete. A foreign-id edit or delete answers `error=…_invalid` (0 rows is
  never success, §6.6), and the step pins that code.
- **Read step:** `leakCheck(name, path, positives)`: B's own markers present (an empty page proves nothing) and every
  entry of `aLeakMarkers()` absent. A new A value goes into `aLeakMarkers()`. Share pages use `shareContentCheck`.
- **Markers:** row ids, emails, pl-PL weights (`123,4`), and dates only in context: `datetime="<date>"` in HTML,
  `dawka;<date>` / `nudności;<date>` in CSV. Never drug names (the dose form lists all of them) and never
  `datetime="<today>"` (/summary prints it as its "generated on" line). /dashboard shows the latest weight, so B's
  weight must stay newer than A's.
- **Collision check:** after changing markers, remove `...seedA` from `steps` once. Every leak step must still PASS.
- **Rate budgets:** the script uses 5/8 auth and 9/10 anonymous `/shared/` requests and fails above either budget.
  The share page allows 30 per 60 s (smoke uses 5 of them), GoTrue 30 sign-ins + sign-ups per 5 min. A new auth or
  anonymous step means raising the budget on purpose, within those limits.
- **Cleanup:** both account deletions are asserted steps in `shareLifecycle`. The `finally` block deletes any account
  left after a failing or throwing step, so CI's empty-DB check never hides the real failure.
- **Prove it:** a write has three layers: the route's `.eq("user_id")`, the operation policy, and the table's
  `*_select_own` policy (Postgres applies it to the rows an UPDATE or DELETE reads). Weakening the first two stays
  green. Break a write by switching the route to `createAdminClient()` (bypasses RLS) without the owner filter:
  exactly that attack's steps go red. Break a read by setting `*_select_own` to `using (true)` (for the export, also
  drop its `.eq("user_id")`). A code break needs `npm run build` and a preview restart. Restore code with
  `git checkout`, a policy with `alter policy … using (auth.uid() = user_id)` or `npx supabase db reset`, a function by
  re-executing its original `pg_get_functiondef` (compare the md5).
- **Command:** from a worktree whose `.dev.vars` came from `npx supabase status -o env`: `npm run build`,
  `npm run preview`, then `BASE_URL=http://localhost:4321 npm run smoke:isolation`. Afterwards the 6 tables of the CI
  empty-DB loop must be empty (without `psql`: `docker exec supabase_db_<project> psql -U postgres -tAc "…"`). CI runs
  it in the `smoke` job after smoke.

## 7. Working with the Agent

- **Oracle first.** Every test prompt states the expected behaviour from §1 or the PRD. "Write
  tests for X" is not a valid phase step.
- **Prove the test can fail.** Each phase has a manual step: weaken exactly the protected
  behaviour, watch exactly one test go red, revert. A test that stays green is rejected.
- **No green-chasing.** If a test fails after a code change, decide which side is wrong before
  editing. Never change an assertion just to make it pass.
- **Mutation score is not a target.** Act only on a survived mutant that would hurt a user.
- **Re-prompt by name.** For E2E, name the anti-pattern: naive assertion, brittle selector, shared
  state, hardcoded wait or no cleanup.
- **Local data only.** Smoke, E2E and capture scripts check that `SUPABASE_URL` is local before they
  create accounts.

## 8. Exclusions and Open Questions

Not worth the test budget (confirmed in the 2026-12-03 interview):

- E2E for rules that unit tests already pin (cycle and protein maths)
- More repo-scan contracts beyond the UI-token and copy rules already in place

No longer excluded (interview Q5), but not planned in any phase: snapshot or visual tests of the
home, auth and marketing pages, and a coverage percentage as a goal or CI threshold. Add one only
through a phase with its own risk row.

Interview answers (2026-12-03):

| #   | Question                        | Answer                                                                          | Effect                                                  |
| --- | ------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | Most afraid of breaking         | Data leaks                                                                      | R1, R2 first; phase 3 moves ahead of phase 5            |
| 2   | Burned before                   | No experience                                                                   | Likelihood rests on churn and roadmap only              |
| 3   | Changed without confidence      | The dashboard page                                                              | Supports R3, R4, R6; E2E first-session spec covers it   |
| 4   | Under-tested today              | Nothing clicks through the app in a real browser; React islands could be broken | Confirms R4 and phase 5                                 |
| 5   | Not worth the budget            | E2E for unit-pinned maths; more repo-scan contracts                             | Exclusion list above                                    |
| —   | Branch protection               | Will upgrade the plan                                                           | Make `ci` and `smoke` required checks after the upgrade |
| —   | Admin role (PRD Access Control) | Out of scope                                                                    | No risk row until the role is built                     |
