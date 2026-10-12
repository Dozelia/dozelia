# pl-PL Decimals on the Tapering Page — Plan Brief

> Full plan: `context/changes/taper-pl-decimals/plan.md`

## What & Why

Roadmap slice S-32 (MS-01). The tapering page shows doses with a dot ("0.25 mg"), which breaks the project wording rule that every decimal shown to a Polish user uses a comma. This slice fixes the two display sites so users read "0,25 mg".

## Starting Point

`src/pages/taper.astro` prints doses raw in the dose select (`{dose} mg`, line 84) and the schedule (`${step.doseMg} mg, raz w tygodniu`, line 123). The option `value` (`String(dose)`) feeds `parseTaperDose`, which matches the dot form exactly.

## Desired End State

Every dose text on `/taper` uses a pl-PL decimal comma ("0,25 mg", "12,5 mg, raz w tygodniu"). Option values and `?dose=` links stay in dot form and keep working; all other wording is byte-identical.

## Key Decisions Made

| Decision         | Choice                                                           | Why (1 sentence)                                                                 | Source  |
| ---------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------- |
| Display vs value | Change only visible text; keep `value`/`dose` param dot form     | `parseTaperDose` reads the dot form and existing links must keep working.        | Roadmap |
| Formatter        | Shared `formatPlDecimal` in `src/lib/utils.ts`                   | Lives next to `plPlural`, unit-testable, avoids another inline `toLocaleString`. | Plan    |
| Regression guard | Unit tests (formatter + `parseTaperDose` round-trip) + text diff | Proves both halves of the roadmap risk line with the smallest footprint.         | Plan    |
| Dashboard helper | Leave `dashboard.astro` `formatNumber` as is                     | Out of S-32 scope; recorded as FOLLOW-UP.                                        | Plan    |

## Scope

**In scope:**

- `formatPlDecimal` helper + tests
- Two display sites in `src/pages/taper.astro`
- `parseTaperDose` round-trip tests

**Out of scope:**

- Option values, query params, taper parsing/ladders
- Any other wording on the page
- Dashboard refactor, repo-wide decimal scan, browser e2e tests

## Architecture / Approach

Pure helper `formatPlDecimal(value) = value.toLocaleString("pl-PL")` (already proven on workerd by the dashboard) is called from the SSR template at the two text sites. The parse path is untouched.

## Phases at a Glance

| Phase                                     | What it delivers                  | Key risk                                       |
| ----------------------------------------- | --------------------------------- | ---------------------------------------------- |
| 1. Format taper doses with pl-PL decimals | Comma decimals on `/taper`, tests | Accidentally formatting the option `value` too |

**Prerequisites:** none (S-32 has no prerequisites; parallel with S-33).
**Estimated effort:** under one session, one phase.

## Open Risks & Assumptions

- `/taper` is protected, so page checks need a signed-in local session (local Supabase); the browser form-submit check stays a NEEDS HUMAN CHECK item.
- Assumes no ladder value reaches 1000 (pl-PL grouping would add a space) — current max is 15 mg.

## Success Criteria (Summary)

- A user on `/taper` sees "0,25 mg" etc. in both the select and the schedule.
- Choosing a dose and submitting still shows the right schedule.
- Nothing else on the page changes.
