# Playwright First-Session E2E — Plan Brief

> Full plan: `context/changes/e2e-first-session/plan.md`
> Research: `context/changes/e2e-first-session/research.md`

## What & Why

Test-plan phase 5 covers risk R4: the first session (sign-up, first dose, meal plan, "dziś
nudności") or a React island can break in a real browser while the server HTML and the HTTP smoke
stay green. We add Playwright specs that click through those flows against a production build and
local Supabase.

## Starting Point

There are no browser tests. The CI `smoke` job already runs local Supabase, a production preview on
:4321, two HTTP smoke scripts and an empty-database check. A shared guard
(`scripts/assert-local-supabase.mjs`) refuses non-local Supabase but does not read the build's own
`dist/server/.dev.vars`.

## Desired End State

`npm run test:e2e` in a worktree builds, previews and runs three specs green with no retries and
leaves the database empty. CI runs them after the isolation smoke against the same preview and
uploads a report on failure. Each spec has been seen to fail on a deliberate break.

## Key Decisions Made

| Decision      | Choice                                                                    | Why (1 sentence)                                                              | Source   |
| ------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------- |
| Server owner  | `webServer` builds and previews locally; CI reuses the job's preview      | One build per CI run and no port clash on :4321 (archived D8).                | Plan     |
| Test users    | Per-run setup user (HTTP) + teardown; first-session spec signs up its own | The CI empty-DB check stays valid and also proves E2E cleanup.                | Plan     |
| Guard         | `globalSetup` calls it; it also checks `dist/server/.dev.vars`            | Closes the stale-build hole for both E2E and smoke.                           | Plan     |
| Retries       | 0 everywhere; traces and screenshots kept on failure                      | Keeps flakiness visible and protects auth and `/shared/` rate budgets.        | Plan     |
| Weight step   | Part of the first-session journey via the profile form                    | The plan needs a weight; this also exercises the `ProfileForm` island.        | Plan     |
| Share spec    | Create, copy (clipboard), anonymous view, revoke, anonymous 404           | Proves the copied link is the revoked one; costs 2 `/shared/` requests.       | Plan     |
| Nausea oracle | Chicken meal (not nausea-friendly) disappears; protein shake stays        | No "light" label exists; the seed and `filterMeals` give a stable observable. | Research |
| Conventions   | `tests/e2e/`, role/label locators, hydration wait, asserted cleanup       | Matches `/10x-e2e-setup` and `/10x-e2e`.                                      | Research |
| CI tooling    | Exact `@playwright/test`; browser installed from the lockfile in the job  | Lesson: CI steps install or pin every tool they call.                         | Research |

## Scope

**In scope:**

- Playwright config, guard extension, `.gitignore`/tsconfig/lint hygiene, `test:e2e` script
- Seed (auth gate), first-session, share-link specs with deliberate-break proofs
- CI step in the `smoke` job with a failure artifact
- Test-plan §6.7 recipe and status updates, `CLAUDE.md` command

**Out of scope:**

- Other browsers, mobile, visual snapshots, retries, `data-testid` markup
- Persistent test user or empty-DB exemptions
- E2E for maths, taper, timeline, export, no-JS and denied-clipboard paths
- Pinning `psql`/`curl` (separate follow-up F4)

## Architecture / Approach

`playwright.config.ts` → `globalSetup` (guard) → `webServer` (local build + preview, or CI reuse)
→ projects `setup` (HTTP sign-up, `storageState`) → `chromium` (seed, first-session, share) →
`teardown` (asserted account delete). The first-session spec owns its own UI-created user and
deletes it through the profile page, with an HTTP fallback.

## Phases at a Glance

| Phase                    | What it delivers                                              | Key risk                                                       |
| ------------------------ | ------------------------------------------------------------- | -------------------------------------------------------------- |
| 1. Foundation + seed     | Pinned Playwright, config, guard on the build copy, seed spec | Type-aware lint or hooks reacting to Playwright files          |
| 2. Users + first session | Setup/teardown and the full first-session spec                | Hydration races on data-creating island submits                |
| 3. Share link            | Copy, anonymous view, revoke, 404                             | Clipboard permissions in headless Chromium                     |
| 4. CI step               | E2E in the `smoke` job, report artifact, red proof            | Shared GoTrue budget (smoke 7 + isolation ≤ 8 + E2E ≤ 6 of 30) |
| 5. Docs                  | Test-plan §6.7 recipe and statuses, `CLAUDE.md`               | Recipe drifting from the config                                |

**Prerequisites:** Docker with `npx supabase start`; a worktree whose `.dev.vars` came from
`npx supabase status -o env` (the main checkout's is not local).
**Estimated effort:** ~3–4 sessions across 5 phases.

## Open Risks & Assumptions

- Assumes sign-up's session cookie does not interfere with the explicit sign-in step that follows.
- `react-hooks` lint rules may fire on Playwright fixtures; phase 1 checks before adding an override.
- A cold local run includes a full build, so the `webServer` timeout must cover it.

## Success Criteria (Summary)

- A broken first-session flow, nausea toggle, profile save, copy button or revoke turns a spec red.
- E2E never runs against a hosted Supabase, locally or in CI.
- CI stays green with E2E included and the database empty afterwards.
