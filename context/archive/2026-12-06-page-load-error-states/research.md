---
date: 2026-12-06T16:59:19+0100
researcher: Claude (Opus 5.5)
git_commit: 2122200
branch: feat/page-load-error-states
repository: Dozelia/dozelia
topic: "How /weight and /profile load data, where a failed read becomes an empty state, and how the dashboard load pattern applies"
tags: [research, weight, profile, dashboard, route-harness, R6]
status: complete
last_updated: 2026-12-06
last_updated_by: Claude (Opus 5.5)
---

# Research: load failures on /weight and /profile

**Git Commit**: 2122200 (origin/master) · **Branch**: feat/page-load-error-states

## Research Question

How do `/weight` and `/profile` load their data today, where does a failed Supabase read turn into an empty
state, how does the dashboard pattern (`loadDashboard` + `dashboardVisibility`, test-plan §6.6 "Pages") apply,
and which tests would protect the change.

## Summary

Both pages read Supabase directly in `.astro` frontmatter, log a failed read, and then render exactly what they
render for "no data". `/weight` runs one read (`weightHistoryQuery`); on error `weightHistoryView(null)` gives
`entries: []`, so the history shows `WEIGHT_LOG_COPY.empty` and the chart shows `WEIGHT_CHART_COPY.tooFew`.
`/profile` runs one read (`profiles … .single()`); any error leaves the four form defaults (`null`, `null`, `[]`,
`false`), with only `PGRST116` treated as expected. Neither page shows an alert.

`/profile` has a second consequence beyond display: the form posts all four fields to `POST /api/profile`,
which `update`s all four (`src/pages/api/profile.ts:50-58`). After a failed load, a user who types a weight
and saves overwrites their stored dietary exclusions with `[]` and the doctor-advised flag with `false`.
Exclusions feed the meal filter (R5), so this is more than a cosmetic empty state.

Frontmatter cannot be tested under plain Vitest (§6.6), so the dashboard moved its load step into
`src/lib/services/dashboard.ts`: a loader that takes the client and returns data plus per-read `failed`
flags, and a pure visibility function that maps flags to sections. The same split fits both pages, each with a
single read, and can be driven by the existing `route-harness` stub.

## Detailed Findings

### /weight

- `src/pages/weight.astro:15-26` — `view = weightHistoryView(null)` default; on `lookupError` logs
  `"<path> history lookup failed"` with code and message, then `view = weightHistoryView(data)` (data is null).
- `src/lib/services/weights.ts:37-43` — `weightHistoryQuery` selects `id, entry_date, weight_kg`, newest
  first, `limit(WEIGHT_HISTORY_LIMIT + 1)` (91).
- `src/lib/services/weights.ts:75-84` — `weightHistoryView(null)` returns `{ entries: [], truncated: false }`.
- `src/components/WeightHistory.astro:29-30` — `entries.length === 0` renders `<EmptyState>{WEIGHT_LOG_COPY.empty}`.
- `src/components/WeightTrendChart.astro:19-30` — `trendChart` with no points gives `null`, which renders
  `<EmptyState>{WEIGHT_CHART_COPY.tooFew}`.
- `WeightLogForm` (line 50) does not depend on the read, so it can stay visible after a failure: logging a new
  weight does not overwrite other data.

### /profile

- `src/pages/profile.astro:12-46` — defaults `weight = null`, `goalWeight = null`, `dietaryExclusions = []`,
  `doctorAdvisedDifferentProtein = false`; reads `profiles` with `.single()`; logs any error except `PGRST116`.
  The comment at lines 30-31 records the empty-form fallback as deliberate ("no clinical figure depends on it").
- `supabase/migrations/20260924225536_create_profiles_table.sql:45` — a trigger `after insert on auth.users`
  creates the profile row, so `PGRST116` (no row) is not expected for accounts created through sign-up.
- `src/pages/api/profile.ts:50-58` — the save updates `weight`, `goal_weight`, `dietary_exclusions` and
  `doctor_advised_different_protein` together; nothing distinguishes "the form was loaded" from "the form was blank".
- `src/components/profile/ProfileForm.tsx:28-59` — props seed the field state; weight is required client-side.
- `DeleteAccountForm` (profile.astro:77) does not depend on the read.

### The dashboard pattern

- `src/lib/services/dashboard.ts:56-124` — `loadDashboard(supabase, userId, todayIso)` runs its reads, logs each
  error via `logLookup` (`"dashboard <what> lookup failed"`, code + message), returns data and
  `failed: { … Boolean(error) }`. The comment at line 27 fixes the contract: a flag is true exactly when the read
  returned an error, never for an empty result.
- `dashboard.ts:128-140` — `dashboardVisibility` is pure: `showLoadFailedAlert` is any flag set; a failed read
  hides the section it would have emptied.
- Note: the dashboard sets `failed.profile` for any profile error, `PGRST116` included (`dashboard.ts:116`),
  while `/profile` excludes `PGRST116`. The two pages currently disagree on that code.
- `src/pages/dashboard.astro:62-72, 130-134` — the page calls the loader, then visibility, and renders one
  destructive `Alert` with `DASHBOARD_COPY.loadFailed` ("Nie udało się wczytać części danych. Odśwież stronę.",
  `src/lib/errors.ts:270-273`). The copy is pinned in `src/lib/errors.test.ts:403-404`.

### Tests that can protect this

- **Loader unit tests with the route harness** (`src/lib/services/dashboard.test.ts` is the reference): `stub.fail(table,
"select", failure(code))`, assert the returned flags, data fallback and `expectLoggedCode(spyOnConsoleError(), code)`.
  The harness `single()` / `maybeSingle()` are pass-throughs (`src/test/route-harness.ts:124-129`), so a
  `PGRST116` case is set up with `stub.fail("profiles", "select", { code: "PGRST116", … })`.
- **Visibility unit tests** — pure function tests, as in `dashboard.test.ts:241-259`.
- **Repo-scan** — `src/lib/profile-taper.repo.test.ts` already reads `profile.astro` and pins its restyle; any
  markup change there has to keep those pins green. `color-scan.repo.test.ts` covers the new alert (the dashboard alert
  uses `variant="destructive"` with `text-card-foreground`, which passes today).
- **E2E** — `tests/e2e/weight-protein.spec.ts:47-53` and `first-session.spec.ts:92-97,151` exercise the happy paths
  of both pages; forcing a Supabase read failure from Playwright against local Supabase has no existing helper, so the
  failure path is cheapest at the loader layer (test-plan §6.6, "Pages").
- Gates for an unattended run: `npm test`, `npm run lint`, `npx astro check` run without Supabase or `.dev.vars`;
  `test:e2e`, `smoke` need a local Supabase and a worktree `.dev.vars`.

## Code References

- `src/pages/weight.astro:15-26` — weight history load and fallback
- `src/pages/profile.astro:24-46` — profile load, PGRST116 exception, fallback
- `src/pages/api/profile.ts:50-58` — save updates all four profile fields
- `src/lib/services/weights.ts:37-43,75-84` — history query and view
- `src/lib/services/dashboard.ts:27,48-53,56-124,128-140` — loader contract, logging, flags, visibility
- `src/pages/dashboard.astro:130-134` — single load-failed alert
- `src/lib/errors.ts:270-273` — `DASHBOARD_COPY.loadFailed`
- `src/test/route-harness.ts:124-129` — `single`/`maybeSingle` pass-through
- `src/lib/services/dashboard.test.ts:1-259` — reference tests

## Architecture Insights

- Load steps that need tests live in `src/lib/services/` and take the client as an argument; pages stay thin.
- Error logging keeps code + message in logs, never in the page (`eslint-disable no-console` with that reason).
- Copy constants live in `src/lib/errors.ts` and are pinned in `errors.test.ts`.

## Historical Context (from prior changes)

- `context/changes/page-load-error-states/change.md` — opened as the deferred part of test-plan phase 4 (R6).
- `context/foundation/test-plan.md` §1 R6 status and §6.6 "Pages" name this exact gap and the loader recipe.
- `context/foundation/lessons.md` "Log the error of every lookup whose null result changes behaviour" — both pages
  already comply with the logging half; the open half is what the user sees.

## Related Research

Not applicable (the refactor-opportunities archive introduced `loadDashboard`; its research was not re-read).

## Open Questions

1. `/profile` after a failed load: hide the form, keep it but block saving, or keep today's editable empty form?
   Saving today's empty form overwrites stored exclusions and the doctor flag (see Summary).
2. Copy: reuse `DASHBOARD_COPY.loadFailed` or add page-specific texts (e.g. for weight history)?
3. `PGRST116`: keep it as "not a failure" on `/profile` (current behaviour) or align with the dashboard?
