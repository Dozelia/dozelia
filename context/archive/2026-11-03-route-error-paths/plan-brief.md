# Route Error Paths and Server-Side Input Limits — Plan Brief

> Full plan: `context/changes/route-error-paths/plan.md`
> Research: `context/changes/route-error-paths/research.md`

## What & Why

Test-plan Phase 4 covers two risks:

- **R6:** when a database call fails, or does nothing, the user is never told "success", and the failure is logged with its code.
- **R8:** out-of-range or crafted input is refused on the server, and the summary CSV cannot carry a spreadsheet formula.

No API route is tested directly today.

## Starting Point

The 11 data routes already check `error`, log the code and redirect with an error code, but nothing proves it. The gaps found:

- `doses/delete` and `weights/delete` report success when 0 rows were deleted.
- `signout` and `account/delete` ignore the `signOut()` result.
- The middleware ignores the `getUser()` error.
- `DoseFieldsSchema` has no tests and no calendar check, and no date has a lower bound.
- The CSV export does not neutralise `= + - @`, tab or CR.

## Desired End State

- **Route tests:** every Supabase call in every API route has a hermetic test that forces it to fail. The test asserts an error redirect (never `success=`) and a log line with the error code.
- **Fixes:** deleting nothing returns an error code, and the three ignored auth errors are logged.
- **Dates:** impossible, pre-2000 and future (Warsaw) dates are refused.
- **CSV:** cells are formula-safe.
- **Docs:** test-plan §6.6 holds the recipe.

## Key Decisions Made

All decisions were taken unattended, using the Recommended or most conservative option. The coordinator asked for the smallest delivery that meets the lessons. The user may override any of these.

| Decision                                        | Choice                                                                                                                                    | Why (1 sentence)                                                                                                                                                                   | Source                                |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Test seam                                       | `vi.mock("@/lib/supabase")` factory, a stub client keyed by table and operation, and a fake `APIContext`, with the harness in `src/test/` | It needs zero production change and a spike proved it works. Rejected: alias-only (needs HTTP mocking), a DI refactor of every route, and the Astro container (breaks the runner). | Research                              |
| Test location                                   | `src/test/routes/*.route.test.ts`, never `src/pages/`                                                                                     | Astro turns every `.ts` under `src/pages/` into a route.                                                                                                                           | Research                              |
| Delete with 0 rows                              | Redirect `dose_invalid` / `weight_invalid`. It needs `.select("id")`                                                                      | This is the same rule and copy the update routes use, so no new copy is needed.                                                                                                    | Coordinator + Plan                    |
| Date lower bound                                | `2000-01-01` for dose and weight dates, using the existing `date_invalid`                                                                 | It blocks absurd dates without rejecting a plausible entry. Alternatives: the drug approval date (Ozempic 2017-12) or "at most N years back".                                      | Plan                                  |
| Date floor in DB                                | Not added (zod only)                                                                                                                      | A migration plus pgTAP is out of proportion for this change.                                                                                                                       | Plan                                  |
| CSV neutralisation                              | Prefix `'` when a cell starts with `= + - @`, tab or CR (OWASP). Ordinary cells stay unchanged                                            | This is the standard mitigation, and the value stays readable. Alternative: refuse the export.                                                                                     | Plan                                  |
| Middleware / sign-out failures                  | Log them, skipping `AuthSessionMissingError`, and keep the current redirects                                                              | This is the smallest change, and auth-js already clears the local session.                                                                                                         | Research + Plan                       |
| Page failed states (dashboard, weight, profile) | Deferred to a follow-up change `page-load-error-states`, recorded in test-plan R6                                                         | It needs loader extraction, new Polish copy and a native-speaker check. Keeping it out keeps this change small.                                                                    | Plan (coordinator: smallest delivery) |
| Share-link creation cap                         | Out of scope; it stays the recorded FOLLOW-UP                                                                                             | It needs a DB trigger, pgTAP on local Supabase and a product number.                                                                                                               | Research                              |

## Scope

**In scope:**

- The route harness.
- Forced-failure tests for 14 route files plus the middleware.
- 4 test-first fixes: deletes reporting success on 0 rows (doses and weights, as one step), sign-out, account-delete sign-out and middleware.
- `DoseFieldsSchema` and limit tests, including the date floor.
- CSV neutralisation.
- test-plan §6.6, §3, §4 and the R6/R8 statuses.

**Out of scope:**

- Page-level failed states.
- The share-creation cap.
- A DB CHECK for the date floor.
- Smoke, E2E and Supabase runs.

## Architecture / Approach

Each route test mocks `@/lib/supabase` (plus `supabase-admin` / `astro:middleware` where needed) with a factory from `src/test/route-harness.ts`. The real handler then runs against a stub client and a fake context. The stub's `from(table)` returns a thenable builder that resolves to the result configured for that table and operation.

Characterisation tests arrive green, so every phase has a deliberate-break step. Each fix starts with a red test.

## Phases at a Glance

| Phase                     | What it delivers                                                                                      | Mode      | Key risk                                         |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------ |
| 1. Seam + dose-save proof | Harness; a failing `POST /api/doses` gives `save_failed` / `dose_duplicate` and is logged             | implement | Mock hoisting and the shape of the thenable stub |
| 2. Remaining routes       | Forced failures for dose, nausea, weight, profile, export, revoke, account and auth                   | implement | The stub must key results by operation           |
| 3. Route fixes            | Delete with 0 rows gives an error; sign-out, account-delete sign-out and middleware errors are logged | tdd       | Logging the normal no-session case               |
| 4. Input limits           | `DoseFieldsSchema` tests, calendar check and the 2000-01-01 floor, with a fixed Warsaw clock          | tdd       | Tests that depend on the clock                   |
| 5. CSV                    | `'` prefix on cells that start a formula                                                              | tdd       | Changing ordinary cells by mistake               |
| 6. Recipe + status        | test-plan §6.6, §3, §4 and R6/R8                                                                      | implement | —                                                |

**Prerequisites:** dependencies installed. No Supabase or network access needed.
**Estimated effort:** about 2–3 sessions.

## Open Risks & Assumptions

- The date floor and the delete error codes are defaults chosen without the user.
- R6 stays only partly covered until `page-load-error-states` lands. The dashboard still swallows 6 lookup errors.
- The stub mirrors the PostgREST builder methods the routes use today. A route that uses a new method needs that method added to the stub.

## Success Criteria (Summary)

- Forcing any Supabase call in any route to fail gives an error redirect and a log line with the code. A test turns red if either regresses.
- Deleting a row that does not exist, or belongs to someone else, never says "deleted".
- Crafted dates, weights and CSV formulas are refused or neutralised on the server.
