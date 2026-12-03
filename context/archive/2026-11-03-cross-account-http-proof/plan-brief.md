# Cross-account HTTP proof (R1, R2) — Plan Brief

> Full plan: `context/changes/cross-account-http-proof/plan.md`
> Research: `context/changes/cross-account-http-proof/research.md`

## What & Why

Test-plan Phase 3. pgTAP proves the RLS policies, but nothing proves that each endpoint and page actually keeps one account's health data away from another, or that a public share link dies on revoke, expiry and account deletion without ever showing a second account's data. This plan adds that proof over HTTP with two real accounts, plus a pgTAP suite for the expiry boundary.

## Starting Point

All 5 id-taking write routes filter by owner and sit behind RLS (two layers); signed-in pages read through RLS only; the share page reads through one security-definer RPC. Smoke (`scripts/smoke.mjs`) runs 53 steps on one account, has no local-Supabase guard, and CI's empty-DB check covers 4 of 6 relevant tables. Expiry already has a pgTAP canary; its boundary does not.

## Desired End State

`npm run smoke:isolation` runs A-vs-B attacks with read-backs, leak checks on every B page and export, and the share lifecycle, then deletes both accounts; it refuses to run unless Supabase and the app are local. A new pgTAP suite pins expiry at `now() ± 1 s` for each lifetime. Both run in the CI `smoke` job. Every phase has a recorded deliberate break that turned exactly its steps red. test-plan §6.9 documents the pattern.

## Key Decisions Made

| Decision                     | Choice                                                                                        | Why (1 sentence)                                                                   | Source          |
| ---------------------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------- |
| Home of the two-account flow | Separate `scripts/smoke-isolation.mjs`                                                        | Smoke's single global cookie jar would force edits to all 53 steps                 | Research / Plan |
| Local guard                  | Shared `scripts/assert-local-supabase.mjs` used by both scripts (Playwright later)            | One check for env, `.dev.vars` and `.env`; also closes the hosted-`.dev.vars` trap | Plan            |
| Expiry proof                 | pgTAP, timestamps rewritten in a rolled-back transaction                                      | Database clock decides expiry; no service-role key in the test script, no sleeping | Plan            |
| Foreign-id delete            | Assert 302 to the owner page + row survives; do not pin `success=`                            | Route answers success for a no-op; freezing that UX is not the goal                | Research / Plan |
| Deliberate break             | Weaken code filter **and** policy for one operation                                           | Two layers: one alone stays green                                                  | Research        |
| Row roles                    | Target and witness rows per kind for A                                                        | One break reddens only its own read-back step                                      | Plan            |
| Cleanup                      | Both accounts deleted in `finally`, deletions asserted                                        | A red run must not also leave rows for the empty-DB check                          | Plan            |
| CI layout                    | Split preview / smoke / isolation steps in the `smoke` job; empty-DB check last over 6 tables | Readable failures; Playwright slots in before the check                            | Plan            |

All decisions were taken unattended using the Recommended option; alternatives are listed in the plan's D1-D9 table.

## Scope

**In scope:** guard module; new isolation script; guard import in smoke; npm script; CI step split and 6-table empty check; pgTAP expiry suite; test-plan §6 and CLAUDE.md commands.

**Out of scope:** changing any route, policy or RPC; HTTP-level expiry; Playwright; route-handler tests; fixing pre-existing CI pins (`setup-cli@latest`, preinstalled `psql`); removing row ids from `shared_summary`.

## Architecture / Approach

Zero-dependency Node script with per-account cookie jars and an anonymous mode, same step format as smoke. Each attack: B acts → B's response asserted → A reads back → A's data unchanged. Each leak check pairs B's own markers (present) with A's ids, email, dates and weight values (absent). The pgTAP suite runs in the existing `test:db` step.

## Phases at a Glance

| Phase                           | What it delivers                                                | Key risk                                  |
| ------------------------------- | --------------------------------------------------------------- | ----------------------------------------- |
| 1. Guard, skeleton, cleanup, CI | Two seeded accounts, deleted at the end; guard; CI steps        | Guard too strict for a dev's local setup  |
| 2. R1 writes                    | B's update/delete/revoke/mass-assign attempts with A read-backs | Single-layer break misread as a weak test |
| 3. R1 reads                     | B's pages and export free of A's markers                        | Marker collision giving a false pass      |
| 4. R2 lifecycle + expiry pgTAP  | Link content, revoke, deletion, expiry boundary                 | Share-page rate limit shared with smoke   |
| 5. Cookbook                     | test-plan §6.9, §6.2/§6.4 notes, statuses, CLAUDE.md            | —                                         |

**Prerequisites:** Docker + `npx supabase start` locally; a worktree whose `.dev.vars` came from `npx supabase status -o env` (never the main checkout's hosted `.dev.vars`).
**Estimated effort:** ~2-3 sessions across 5 phases.

## Open Risks & Assumptions

- Rate budgets (30 anonymous share requests/min, 30 auth requests/5 min) are shared with smoke and later Playwright.
- Mass-assignment checks use a stand-in uuid because A's auth id is not exposed over HTTP; the RLS `with check` side is covered by pgTAP.
- Open for the user: should a foreign-id delete answer an error instead of `success=…_deleted`?

## Success Criteria (Summary)

- B cannot change, delete, revoke or see any of A's data on any route, page or export, shown by A's read-backs.
- A's links die on revoke, expiry boundary and account deletion; B's link survives A's deletion and never shows A's data.
- CI `smoke` job runs it all and still ends with an empty database.
