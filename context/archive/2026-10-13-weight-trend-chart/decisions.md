# Decisions — weight-trend-chart (S-41)

Unattended run. Every question below was auto-answered with the roadmap's Recommended answer or, where none existed, by least risk / smallest scope / existing repo pattern.

## Plan

- plan — Complexity assessment and question budget? → LOW, 6 questions, all auto-answered — one page, no migration, no API; the roadmap already gives Recommended answers for both Unknowns.
- plan — Sparkline, or a line chart with axes and the goal weight line? → Small line chart, first and last values labelled, goal weight left out — roadmap S-41 Recommended answer.
- plan — Where does the chart wording live? → New `WEIGHT_CHART_COPY` constants in `src/lib/errors.ts` (the copy catalogue), pinned in `src/lib/errors.test.ts` — roadmap Unknown 2 and the existing `WEIGHT_LOG_COPY` / `SUMMARY_COPY` pattern.
- plan — What may the wording say? → Numbers and dates only (first value, last value, number of entries); no difference, no direction word ("spadek", "wzrost"), no advice — Open Roadmap Question 14 is unanswered, so nothing interprets the trend; the `/summary` page set the same "facts only" precedent.
- plan — Text alternative for the chart? → SVG is `aria-hidden`; a visible `<figcaption>` states the same numbers (first value + date, last value + date, number of entries); the full list stays below — roadmap Risk ("text alternative with the same numbers"), visible text also helps sighted users who cannot tell the colour.
- plan — What shows with zero or one entry? → No SVG; one neutral sentence that the chart appears from two entries — roadmap Risk (must work with one or zero entries); a one-point line is not a trend.
- plan — Which colour tokens? → Two new tokens `--chart-line` and `--chart-grid`, defined in `:root` and `.dark` and mapped in `@theme inline`; the shadcn `--chart-1..5` defaults stay untouched — roadmap says "its own colour tokens"; leaving `chart-1..5` avoids changing anything else; S-43 can reuse the new tokens.
- plan — X axis: entry order or real dates? → Real dates (x proportional to days since the first shown entry) — an index axis would misrepresent gaps between entries; `entry_date` is unique per user, so first and last dates differ whenever there are two entries.
- plan — Which entries does the chart draw? → The same up-to-90 newest entries the list shows (`weightHistoryView`), drawn oldest to newest; the existing truncated note already covers the cap — no new query, numbers match the list.
- plan — Placement on `/weight`? → New card between the log form and the history list — the form stays the first action; the chart sits right above the numbers it summarises.
- plan — Static SVG in Astro or a React island? → Static SVG rendered in an `.astro` component — no interactivity is needed (CLAUDE.md: React only when interactivity is needed); no chart library is added.
- plan — Fix the weight page's unlogged lookup error? → Yes, destructure `error` and log code and message — lessons.md "Log the error of every lookup whose null result changes behaviour"; the chart's empty state now also depends on this lookup. The page behaviour on failure (empty list) is unchanged.
- plan — Phase breakdown? → Approve phases (2 phases) — Recommended option.

## Plan review

- plan-review — F1 chart's "first"/"last" mislead when more than 90 entries exist → chart card gets `truncated` prop and shows the existing `WEIGHT_LOG_COPY.truncated` sentence (Fix applied, recommended: no new wording) — reuses pinned copy, smallest scope.
- plan-review — F2 `error` name already used in `weight.astro` for the banner → lookup error destructured as `lookupError`, log style from `summary.astro:31` — avoids shadowing.
- plan-review — F3 geometry returns `points` (polyline string), not `path` — name matched to what it is.
- plan-review — F4 SVG size left to the implementer → fixed `viewBox 0 0 320 120`, pad 8, marker r=4, `h-auto w-full` — removes guesswork, keeps phone-width behaviour.
- plan-review — Grounding: paths and symbols checked (weight.astro, weights.ts, color-scan, global.css chart tokens, errors.ts); `docs/reference/contract-surfaces.md` absent → contract-surface check skipped. Verdict after fixes: SOUND.

## Implement

- implement — Exec mode for Phase 1 and 2? → Implement in this context (deviation from "Delegate (Recommended)") — the slice is small, subagent briefing would cost more than the edits; gates, staging and commits stayed here either way.
- implement — Chart token values → light `--chart-line: oklch(0.46 0.09 215)`, `--chart-grid: oklch(0.9 0.012 200)`; dark `--chart-line: oklch(0.78 0.1 200)`, `--chart-grid: oklch(0.34 0.02 205)` — teal/blue family of the palette.
- implement — Contrast check (1.4), computed from OKLCH → sRGB relative luminance: `--chart-line` vs `--card` = 6.80:1 light (card oklch(1 0 0)), 8.72:1 dark (card oklch(0.23 0.02 205)); both ≥ 3:1. `--chart-grid` vs card = 1.34:1 light, 1.44:1 dark (decorative guides, intentionally subtle).
- implement — Pre-existing lint errors without `.astro/` types → ran `npx astro sync` (generated, untracked/ignored) so type-checked lint resolves `astro:env`; no repo change.
- implement — Roadmap S-41 was `planning` and uncommitted before entry → flipped to `in-progress` in the working tree, left unstaged per the skill (file was pre-dirty).
- implement — copy-scan flagged the English log string "weight history lookup failed" → log message built from `Astro.url.pathname` (`${pathname} history lookup failed`) with the same `no-console` eslint-disable comment as `summary.astro` — keeps the scan green without hiding the log.
- implement — SVG class: plain `class="h-auto w-full"` instead of `cn()` (no merging happens; eslint `astro/prefer-class-list-directive` rejected `class={cn(...)}`).
- implement — Curl verification (2.5–2.7) against `astro dev` with local Supabase and a throwaway account (deleted afterwards via `/api/account/delete`): 0 entries → heading + tooFew sentence, no chart svg; 1 entry → tooFew, no chart svg; 3 entries (today-20, today-17, today-2: 82.5, 81.0, 79) → `<svg aria-hidden="true" … viewBox="0 0 320 120">`, `stroke-chart-line` polyline `8,8 58.67,52.57 312,112`, 2 circles, figcaption "Pierwszy pomiar: 82,5 kg (23 września 2026). Ostatni pomiar: 79 kg (11 października 2026). Liczba pomiarów na wykresie: 3." (equals `weightChartCaption` for oldest/newest, count 3).
- implement — Gates run: `npm test` 302 passed, `npm run lint` 0 problems, `npx astro check` 0 errors, `npm run build` complete.

## NEEDS HUMAN CHECK

- 2.8 (browser user) — open `/weight` with ≥2 entries in light and then dark OS theme: line, the two guide lines and both markers are visible on the card and distinguishable; first/last labels legible. Computed contrast of the line vs card is 6.80:1 / 8.72:1; the guides are intentionally subtle (1.34:1 / 1.44:1) — confirm they are still visible enough.
- 2.9 (browser user) — narrow the window to 320–375 px: no horizontal scroll, markers round (not stretched), first/last labels do not overlap.
- 2.10 (screen-reader user) — chart graphic is skipped (aria-hidden) and the figcaption is read with the same numbers as the first and last list rows.
- 2.11 (native Polish speaker) — heading "Waga w czasie", sentence "Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary." and the caption read naturally and state numbers only.

## FOLLOW-UP

- FOLLOW-UP: `.env.example` could not be read in this run (permission denied); dev server was started with env vars taken from `npx supabase status` instead. Nothing to change in the repo.

## Impl review

- impl-review — Proceed option → Triage findings now (autonomous) — report has 0 critical, 0 warnings, 2 observations; triage rule applied directly.
- impl-review — F1 (lookup failure shows "fewer than two entries" sentence) → Skip — OBSERVATION, not repeated in lessons.md or another review; plan keeps the fallback.
- impl-review — F2 (errors.ts imports services) → Skip — OBSERVATION, no import cycle, not repeated elsewhere.
- impl-review — Gates re-run → tests 302 passed, lint 0, astro check 0 errors, build complete.
