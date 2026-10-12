# Dose History View — Plan Brief

> Full plan: `context/changes/dose-history-view/plan.md`

## What & Why

Roadmap slice S-29 (MS-01, FR-003): show the user every saved dose as a list on the dashboard, newest first, with the drug and date of each. Today only the latest dose can be seen, so an older wrong entry cannot be found. This slice is the read-only base for S-30 (edit any dose) and S-31 (delete any dose).

## Starting Point

The dashboard loads one dose through `latestDoseQuery` (`src/lib/services/doses.ts`) and derives the cycle day, next-dose-due and meal plan from it. Doses are owner-only through the existing `doses_select_own` RLS policy, already proven by pgTAP. Copy lives in `src/lib/errors.ts`, and the repo-wide English-copy and colour scans already cover new components.

## Desired End State

A "Historia dawek" card in the dashboard's left column lists up to the newest 52 doses (drug label + full Polish date, e.g. "Wegovy · 5 października 2026"). With no doses it shows "Nie masz jeszcze zapisanych dawek."; with more than 52 it adds "Pokazujemy 52 najnowsze dawki.". The cycle card and the meal plan are unchanged, and the first row is always the dose the cycle card shows.

## Key Decisions Made

| Decision           | Choice                                                                  | Why (1 sentence)                                                                                    |
| ------------------ | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| List size          | Newest 52 (a year of weekly doses), no "show more", note on overflow    | Bounds the read and the page; pagination has no roadmap ask.                                        |
| Latest-dose source | Keep `latestDoseQuery` untouched; add `doseHistoryQuery`, same ordering | The roadmap risk (cycle/meal plan must not change) holds by construction.                           |
| Wording            | `DOSE_HISTORY_COPY` in `src/lib/errors.ts`, pinned in `errors.test.ts`  | Same pattern as `DOSE_EDIT_COPY`; already inside the English-copy scan.                             |
| Empty state        | Card always rendered, empty-state line when there are no doses          | The roadmap requires it to work with none; a fresh smoke account can prove it.                      |
| Date format        | `pl-PL`, day + long month + year, `timeZone: "UTC"`                     | History spans years; UTC avoids a day shift on a `YYYY-MM-DD` date, like the existing `formatDate`. |
| Component          | Static `DoseHistory.astro`, no React                                    | No interactivity in this slice.                                                                     |

## Scope

**In scope:** history query + pure helpers with unit tests; Polish copy constant; `DoseHistory.astro`; dashboard wiring; smoke check of the empty state.

**Out of scope:** per-row edit/delete (S-30/S-31); pagination; migrations or new RLS/pgTAP; per-row cycle values; changes to the latest-dose consumers.

## Architecture / Approach

`dashboard.astro` adds `doseHistoryQuery` to its existing `Promise.all`, passes the rows through `doseHistoryView` (cap 52, overflow flag from fetching 53) and renders `<DoseHistory doses truncated />`. Rows are formatted with `DRUG_LABELS` and `formatDoseDate`. RLS limits the rows to the signed-in user.

## Phases at a Glance

| Phase                              | What it delivers                                                      | Key risk                                        |
| ---------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------- |
| 1. History query, helpers and copy | `doseHistoryQuery`, `doseHistoryView`, `formatDoseDate`, copy + tests | Ordering drifting from `latestDoseQuery`        |
| 2. History card on the dashboard   | `DoseHistory.astro`, dashboard wiring, smoke step                     | Accidentally changing what the cycle card reads |

**Prerequisites:** local Supabase (`npx supabase start`) for smoke and manual curl checks; `npx astro sync` before lint in a fresh worktree.
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- The three Polish strings need a native-speaker check (NEEDS HUMAN CHECK at implementation).
- Layout at phone/desktop width and in dark mode can only be checked in a browser.
- Workers runtime is assumed to format `pl-PL` dates the same as Node (the dashboard already relies on this).

## Success Criteria (Summary)

- A user with doses sees all of them (up to 52) newest first with drug and date; a user with none sees the empty state.
- Another account's doses never appear.
- The cycle day, next-dose-due and meal plan are exactly what they were before the slice.
