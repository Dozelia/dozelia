# Load failures on /weight and /profile — Plan Brief

> Full plan: `context/changes/page-load-error-states/plan.md`
> Research: `context/changes/page-load-error-states/research.md`

## What & Why

When the Supabase read behind `/weight` or `/profile` fails, the page looks exactly like an account with no data. On
`/profile` that empty form can be saved and overwrite the stored dietary exclusions (input to the meal filter) and the
doctor-advised flag. This closes the open `/weight` and `/profile` part of risk R6.

## Starting Point

Both pages query Supabase in frontmatter, log a failed read, and render the empty-data UI. The dashboard already solved
the same problem with a testable loader (`src/lib/services/dashboard.ts`) and one load-failed alert.

## Desired End State

A failed read shows one destructive alert with the shared text "Nie udało się wczytać części danych. Odśwież stronę.".
`/weight` hides the history and chart but keeps the form for logging a weight. `/profile` shows the alert instead of the
form and keeps the delete-account section. Failures are still logged with their code.

## Key Decisions Made

| Decision                   | Choice                                            | Why (1 sentence)                                                           | Source   |
| -------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------- | -------- |
| Testable load step         | Loader per page in `src/lib/services/`            | Frontmatter does not run under Vitest; same split as `loadDashboard`.      | Research |
| `/profile` after a failure | Hide the form, keep the delete-account section    | An empty form cannot be saved, so stored exclusions cannot be overwritten. | Plan     |
| Alert text                 | Shared `LOAD_FAILED_MESSAGE`, reused by dashboard | One message app-wide, already pinned; no new copy to approve.              | Plan     |
| `PGRST116` on `/profile`   | Still "no profile yet": empty form, no alert      | Keeps today's documented behaviour; the sign-up trigger makes it rare.     | Plan     |
| E2E                        | No new spec                                       | No Playwright helper forces a read failure; the loader layer covers it.    | Research |

## Scope

**In scope:** `LOAD_FAILED_MESSAGE` in `errors.ts`; `weight-page.ts` and `profile-page.ts` loaders with tests;
`weight.astro` and `profile.astro` switched to them; test-plan R6/§4/§6.6 sync.

**Out of scope:** API routes (including the four-field profile save), dashboard `PGRST116` handling, page-specific
texts, `ProfileForm`/`DeleteAccountForm`, new E2E specs, behaviour without Supabase or user.

## Architecture / Approach

Page → `loadX(supabase[, userId])` → `{ data…, failed }`. The loader logs `"<what> lookup failed"` with code and
message; the page renders the alert and hides the affected sections when `failed` is true.

## Phases at a Glance

| Phase                                  | What it delivers                                   | Key risk                                   |
| -------------------------------------- | -------------------------------------------------- | ------------------------------------------ |
| 1. Shared load-failed text and /weight | Shared constant, weight loader + tests, page alert | Breaking the existing `DASHBOARD_COPY` pin |
| 2. /profile                            | Profile loader + tests, alert instead of the form  | Repo-scan pins on `profile.astro`          |
| 3. Test-plan sync                      | R6 status, §4 deferred list, §6.6 references       | Touching unrelated rows of a wide table    |

**Prerequisites:** worktree with `npm ci`; automated gates need no Supabase or secrets.
**Estimated effort:** one unattended run of three phases; manual checks afterwards with local Supabase.

## Open Risks & Assumptions

- Manual browser checks and `npm run test:e2e` need a local Supabase and `.dev.vars`, so they wait for human review.
- Assumes no other page depends on the inline profile query being in `profile.astro`.

## Success Criteria (Summary)

- A failed read never looks like "no data" on `/weight` or `/profile`.
- The empty profile form cannot be saved after a failed read.
- Loader tests fail when the failure flag or the logging is removed.
