# E2E Browser Gaps — Plan Brief

> Full plan: `context/changes/e2e-browser-gaps/plan.md`

## What & Why

Phase 5 covered the first session and the share link. Six browser-only behaviours still rely on
manual checks or nothing: auth client validation, the delete-account guard, the copy-link fallbacks
(denied clipboard, JavaScript off), dose edit/delete and weight → protein target. This change adds
Playwright specs for them, caps the suite's Supabase Auth requests, and finishes test-plan phase 6.

## Starting Point

Playwright 1.65.1 with a guarded config, a per-run user (setup/teardown), three specs and a CI step
in the `smoke` job (archived `2026-12-03-e2e-first-session`). The share-link spec assumes it is the
only link creator; nothing enforces the GoTrue budget shared with both smoke scripts.

## Desired End State

Nine tests pass from a cold server and in CI, each seen to fail on a deliberate break; a run makes at
most 10 GoTrue requests or teardown fails; the database is empty afterwards. The test plan's cookbook
and statuses are current and `CLAUDE.md` has a short "How we test" section.

## Key Decisions Made

| Decision         | Choice                                                                          | Why (1 sentence)                                                           | Source |
| ---------------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------ |
| Scope            | The six scenarios; no taper/timeline/export/other browsers                      | They break only in the browser; the rest is pinned by unit and HTTP tests. | Plan   |
| Data-spec users  | One fresh user per data spec, seeded over HTTP, asserted cleanup                | Specs stay independent of each other and of the run user's state.          | Plan   |
| Auth budget      | File-based counter, `AUTH_REQUEST_CAP = 10`, enforced in teardown               | Budget creep fails loudly instead of as CI rate-limit flakes.              | Plan   |
| Phase 6          | Last phase of this change                                                       | One PR and one archive; §6.7 changes here anyway.                          | Plan   |
| Denied clipboard | Init script makes `writeText` reject                                            | Headless Chromium does not reject reliably on its own.                     | Plan   |
| Share-link spec  | Counts only its own link                                                        | The fallback specs also create links on the run user and run first.        | Plan   |
| Dose oracle      | Delete today's dose → "Dzień 4 / 7"; edit to 5 days ago → day 6, pierogi listed | Days 1–5 share one meal list; day 6 is the first visible plan change.      | Plan   |
| Weight oracle    | 80 kg profile "96g" → log 90 kg → "108g"                                        | The latest entry wins over the profile weight (1.2 g/kg, rounded).         | Plan   |

## Scope

**In scope:**

- `auth-validation`, `delete-guard`, `share-copy-fallbacks`, `dose-edit-delete`, `weight-protein` specs
- Share-link spec independence; fresh-user and seeding helpers; auth-request counter and cap
- CI verification on the PR (no workflow change)
- Test-plan §3/§4/§6 sync, `CLAUDE.md` "How we test", replaced manual checks in `decisions.md`

**Out of scope:**

- Taper, timeline, CSV export, meal-filter combinations, other browsers, mobile, insecure context
- Retries, `data-testid`, CI workflow changes
- R6 page-load error states and R8 input checks (recorded as deferred)

## Architecture / Approach

Same harness as phase 5: guard → webServer (local build or CI reuse) → `setup` (run user, counter
reset) → specs (no-data specs on the run user or anonymous; data specs on their own HTTP-created,
HTTP-seeded users) → `teardown` (delete run user, assert auth count ≤ 10).

## Phases at a Glance

| Phase               | What it delivers                                            | Key risk                                          |
| ------------------- | ----------------------------------------------------------- | ------------------------------------------------- |
| 1. No-data checks   | Validation, delete guard, copy fallbacks; share-link scoped | Clipboard and no-JS contexts behaving differently |
| 2. Data specs + cap | Dose edit/delete, weight → protein, auth counter and cap    | Counting UI sign-ups; Warsaw date arithmetic      |
| 3. CI verification  | Green `smoke` job with all specs                            | Shared GoTrue budget in one CI window             |
| 4. Phase 6 docs     | Cookbook, statuses, "How we test", replaced-check table     | Docs drifting from the config                     |

**Prerequisites:** local Supabase running; the worktree's local `.dev.vars`.
**Estimated effort:** ~2–3 sessions across 4 phases.

## Open Risks & Assumptions

- ICU date strings in row labels ("4 grudnia 2026") are taken from `formatDoseDate`, not retyped.
- A run's GoTrue count (9) leaves one request of margin under the cap for a cleanup re-sign-in.

## Success Criteria (Summary)

- Breaking validation, the delete guard, a copy fallback, dose delete or weight precedence turns a spec red.
- A run that exceeds the auth budget fails with a clear count.
- CI stays green and the database empty with all specs included.
