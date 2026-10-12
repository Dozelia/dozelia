<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Delete Any Saved Dose

- **Plan**: context/changes/dose-delete-any/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-12
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 0 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Automated gates re-run at review time: `npm test` 215 passed, `npm run lint` clean, `npx astro check` 0 errors, `npm run build` OK. Not run: 2.5 `npm run smoke` and manual rows 1.4, 2.7–2.11 (live checks skipped by lead decision; listed under NEEDS HUMAN CHECK in decisions.md).

Smoke steps were read statically because they were never executed. Checked against the built server chunk and the dashboard template: the delete-id regex matches the compiled form `action="/api/doses/delete"><input type="hidden" name="dose_id" value="…">` (Astro `addAttribute` emits ` value="…"`); `action="/api/doses/update"` occurs exactly 3 times with no weight (2 rows + cycle card); the confirm button text is one React text node, so `Usuń dawkę: Mounjaro` contains no `<!-- -->` separator; `Dzień 4 / 7` (Ozempic, 3 days, L=7) and `Dzień 21 od ostatniej dawki` (Mounjaro, 20 days, L=7, W=4 → `missed`) match `doseCycleStatus` and the template; the expected redirects match `api/doses.ts` (`success=1`) and `api/doses/delete.ts` (`success=dose_deleted`); the two doses differ in drug and date, so the duplicate guard does not fire; the delete steps read `deleteIds` lazily inside closures. Only F1 below remains.

## Findings

### F1 — Smoke dose dates can be a day off around a DST change

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:43-46
- **Detail**: `warsawDateDaysAgo` subtracts `days × 24 h` from the current instant, then formats it in Warsaw. When the 20-day span crosses a DST change, the result is shifted by an hour. In the hour before Warsaw midnight that moves it to the next calendar day. Example: at 2026-11-01 23:30 CET, 20×24 h earlier is 2026-10-13 00:30 CEST. That date is 19 days back, not 20, so the server renders "Dzień 20" and the "Dzień 21 od ostatniej dawki" step fails for a reason that is not a bug. The server counts in calendar days (`doseCycleStatus` on `todayInWarsaw`), so the smoke test should do the same.
- **Fix**: Take today's Warsaw date string and subtract whole days with UTC date arithmetic (`new Date(Date.parse(today) - days * 86_400_000).toISOString().slice(0, 10)`), the same way `cycle.ts addDays` does.
- **Decision**: FIXED

### F2 — Delete confirm button cannot wrap and overflows at phone width

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/DoseHistory.astro:70
- **Detail**: `buttonVariants` sets `whitespace-nowrap`. The confirm text "Usuń dawkę: Mounjaro, 30 października 2026" at 17 px semibold is about 380 px wide. At a 375 px viewport the button content box is about 263 px (375 − 2×16 main gutter − 2×20 card padding − 2×20 button padding). The text overflows the card, and because a grid item's min-width is auto, the page can scroll sideways. This breaks the plan's "no horizontal scroll at ~375 px" requirement (2.11). The meal-plan button this replaces had short static text, so the problem is new.
- **Fix**: Add `whitespace-normal` to the button's `className` (merged by `cn()`/tailwind-merge over `whitespace-nowrap`; `size="touch"` uses `min-h-12`, so the button grows in height). Browser confirmation stays with 2.11.
- **Decision**: FIXED
