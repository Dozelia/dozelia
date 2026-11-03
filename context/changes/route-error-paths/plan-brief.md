# Route Error Paths and Server-Side Input Limits — Plan Brief

> Full plan: `context/changes/route-error-paths/plan.md`
> Research: `context/changes/route-error-paths/research.md`

## What & Why

Test-plan Phase 4 covers two risks:

- **R6:** a failed database read or write must never look like success or like "no data". The user is told it failed, and the failure is logged with its code.
- **R8:** out-of-range or crafted input is refused on the server, and the summary CSV cannot carry a spreadsheet formula.

Nothing tests the API routes directly today, and several pages turn a failed lookup into an empty state.

## Starting Point

- **Routes:** all 11 data routes already check `error`, log the code and redirect with an error code, but nothing proves it. `signout` and `account/delete` ignore the `signOut()` result.
- **Pages and middleware:** the dashboard swallows 6 lookup errors. The weight page and the profile page log a failure but render an empty state (on the profile page, a blank form that can be saved). The middleware ignores the `getUser()` error.
- **Dose dates:** they lack a calendar check, and no date has a lower bound.
- **CSV:** it does not neutralise `= + - @` / tab / CR.

## Desired End State

- Every Supabase call in every API route has a hermetic test. Each test forces the call to fail and asserts two things: the redirect is an error, never `success=`, and the error was logged with its code.
- Dashboard, weight and profile show "could not load" messages instead of false empty states, and log every failure.
- Impossible, pre-2000 and future dates are refused.
- CSV cells are formula-safe.
- test-plan §6.6 holds the recipe.

## Key Decisions Made

All decisions were taken unattended, using the Recommended or most conservative option. The user may override them.

| Decision                              | Choice                                                                                                                                               | Why (1 sentence)                                                                                                                                                  | Source   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Complexity / questions                | MEDIUM, 0 live questions (unattended run). Recommended defaults below                                                                                | Research settled the facts. What remains are product defaults, recorded here for override.                                                                        | Plan     |
| Test seam                             | `vi.mock("@/lib/supabase")` factory, a stub client keyed by table and operation, and a fake `APIContext`. Harness in `src/test/`                     | Zero production change, proven by a spike. Rejected: alias-only (needs HTTP mocking), DI refactor of every route, and the Astro container (breaks the runner).    | Research |
| Test location                         | `src/test/routes/*.route.test.ts`, never `src/pages/`                                                                                                | Astro routes every `.ts` under `src/pages/`.                                                                                                                      | Research |
| Date lower bound                      | `2000-01-01` for dose and weight dates, rejected with the existing `date_invalid`                                                                    | Blocks absurd dates without rejecting any plausible entry, and needs no new copy. Alternatives: the drug's approval date (Ozempic 2017-12) or "max N years back". | Plan     |
| Date floor in DB                      | Not added (zod only)                                                                                                                                 | Avoids a migration plus pgTAP in a test-focused change. The DB still accepts old dates from a crafted direct API call.                                            | Plan     |
| CSV neutralisation                    | Prefix `'` when a cell starts with `= + - @`, tab or CR (OWASP). Ordinary cells unchanged                                                            | Standard mitigation that keeps the value readable. Alternative: refuse the export.                                                                                | Plan     |
| Dashboard failures                    | A per-section failed message for profile, latest dose, history and meals. Nausea-today and latest weight keep their documented fallbacks, now logged | The pattern already used on `summary.astro`. The protein-target fallback stays deliberate (lessons.md). Alternative: one page-level alert.                        | Plan     |
| Profile load failure                  | Alert, and hide `ProfileForm` (the delete-account form stays)                                                                                        | Prevents saving blanks over the stored exclusions. Alternative: show the form with a warning.                                                                     | Plan     |
| Middleware outage                     | Log (skipping `AuthSessionMissingError`); keep the redirect to sign-in                                                                               | Smallest change. Alternative: a "service unavailable" page.                                                                                                       | Plan     |
| Sign-out failure                      | Log; keep the redirect to `/`                                                                                                                        | auth-js already clears the local session.                                                                                                                         | Research |
| Share-link creation cap               | Out of scope; stays the recorded FOLLOW-UP                                                                                                           | Needs a DB trigger, pgTAP on local Supabase and a product number.                                                                                                 | Research |
| Delete with 0 rows still says success | Out of scope (R1, Phase 3)                                                                                                                           | Ownership concern, not an error path.                                                                                                                             | Research |

## Scope

**In scope:**

- Route harness.
- Forced-failure tests for 14 route files.
- 3 route/middleware log fixes.
- 3 page loaders with failed states.
- Date rules and boundary tests.
- CSV neutralisation.
- test-plan §6.6, §3, §4 and the R6/R8 statuses.

**Out of scope:**

- Share-creation cap.
- A DB CHECK for the date floor.
- R1 no-op deletes.
- Testing `.astro` frontmatter directly.
- Smoke, E2E and Supabase runs.

## Architecture / Approach

Each route test mocks `@/lib/supabase` (plus `supabase-admin` / `astro:middleware` where needed) with a factory from `src/test/route-harness.ts`. The real handler runs against a stub whose `from(table)` returns a thenable builder resolving to a per-(table, op) configured result, with a fake context. Page frontmatter loads move into `src/lib/services/*` loaders that return `failed` flags, tested with the same stub. Characterisation tests arrive green, so every phase has a deliberate-break step. Each fix is red first.

## Phases at a Glance

| Phase                               | What it delivers                                                              | Mode      | Key risk                                 |
| ----------------------------------- | ----------------------------------------------------------------------------- | --------- | ---------------------------------------- |
| 1. Seam + dose-save proof           | Harness; `POST /api/doses` failure → `save_failed` / `dose_duplicate`, logged | implement | Mock hoisting / thenable stub shape      |
| 2. Dose and nausea routes           | update/delete/upsert/delete failures                                          | implement | Stub must key by operation               |
| 3. Weight and profile routes        | insert/update/delete/profile update failures                                  | implement | —                                        |
| 4. Summary, revoke, account, auth   | export all-or-nothing, revoke, deleteUser, signin/signup                      | implement | Thrown error has no code                 |
| 5. Swallowed auth/middleware errors | signout, account-delete signOut, middleware getUser logged                    | tdd       | Logging the normal no-session case       |
| 6. Page loaders                     | weight, profile, dashboard failed states plus logs                            | tdd       | Highest-churn file (dashboard); new copy |
| 7. Input limits                     | calendar check + 2000-01-01 floor; boundary tests                             | tdd       | Clock-dependent tests (fake timers)      |
| 8. CSV neutralisation               | `'` prefix for formula-leading cells                                          | tdd       | Changing ordinary cells by mistake       |
| 9. Recipe + status                  | test-plan §6.6, §3, §4, R6/R8                                                 | implement | —                                        |

**Prerequisites:** deps installed. No Supabase or network needed.
**Estimated effort:** ~3–4 sessions.

## Open Risks & Assumptions

- The date floor and the dashboard/profile UX are product defaults chosen without the user. Confirm them before Phases 6–7.
- The new Polish copy needs a native-speaker read (NEEDS HUMAN CHECK).
- The stub client mimics the PostgREST builder surface the routes use today. A route that starts using a new builder method needs that method added to the stub.

## Success Criteria (Summary)

- Forcing any Supabase call in any route to fail gives an error redirect and a log with its code, and a test fails if either regresses.
- No page shows "no data" or a saveable blank form when its lookup failed.
- Crafted dates, weights and CSV formulas are refused or neutralised server-side.
