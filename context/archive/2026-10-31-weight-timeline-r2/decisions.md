# Decisions — weight-timeline-r2 (S-48)

Unattended run. Every question was auto-answered with the "(Recommended)" option or, where none existed, by least risk / reversible / smallest scope / existing repo pattern / roadmap slice.

## Plan

- plan — Complexity assessment and question budget? → MEDIUM, 8 questions, all auto-answered — two pages, three components, one stylesheet, one repo test, no API or migration; roadmap Unknown and orchestrator notes already settle the weight field.
- plan — Weight field: prototype text input or the app's number field? → Keep the app's `type="number"` field (min 30, max 300, step 0.1) — roadmap S-48 Unknown Recommended answer and orchestrator decision; README "Keep the app's behaviour".
- plan — Chart numbers: adopt the prototype's three stat tiles ("Pierwszy pomiar" / "Ostatni pomiar" / "Liczba pomiarów na wykresie" with short dates) or keep the app's first/last row and figcaption? → Keep the app's text exactly (first value + long date, last value + long date, `weightChartCaption` figcaption), restyled as two muted tiles — wording is frozen and proven by an empty `<main>` text diff; tiles would add lines and a new short-date format. Text alternative keeps the same numbers and no direction word (Open Roadmap Question 14).
- plan — What does the drawn chart show? → Gridlines and y-axis tick labels (low, middle, high, pl-PL numbers) in `--chart-axis`, the line and round markers (first and last larger, last filled) in `--chart-line`; no x-axis date labels and no value labels on the markers — the HTML row right under the chart already shows both, and leaving them out avoids a new date format.
- plan — How is the SVG drawn so the 13 px axis labels never scale? → Fixed 200 px height; a 46 px y-axis SVG column next to a plot SVG whose coordinates are percentages (segments as `<line>`s, circles with a px radius), both `aria-hidden` — the current `viewBox` scaling would shrink 13 px labels below `--text-caption` on a phone; no React island or measuring script (CLAUDE.md: React only for interactivity).
- plan — How does the chart-token repo test stay meaningful? → Add a pure OKLCH→WCAG contrast helper (`src/lib/contrast.ts`, unit-tested against white/black 21:1 and identical colours 1:1) and assert from `global.css`: `--chart-axis` ≥ 4.5:1 and `--chart-line` ≥ 3:1 on `--card` in light and dark; all three tokens defined in both themes and mapped in `@theme inline` — "defined" alone would pass with any value; grid stays decorative (values also in text) and is only checked as defined.
- plan — Weight history edit/delete: prototype's JS toggle buttons or the app's `<details>`? → Keep `<details>`/`<summary>` (works without JavaScript), restyled as outline buttons with decorative icons and a muted expanded panel — smallest change, same accessible names and text.
- plan — Shared empty state for the family? → New `src/components/EmptyState.astro` (dashed `border-input`, `bg-card`, `rounded-lg`, `p-4`, muted text, slot) used by the chart, weight history, timeline list and the timeline failure message — one definition for "shared empty states" (MS-03); S-49 can reuse it.
- plan — Two-column weight layout breakpoint? → The existing `shell:` breakpoint (860 px): form 5 / chart 7 columns, history full width below — matches the prototype `.g2.w57` container rule; below 860 px everything stacks in DOM order (form, chart, history), so the text order is unchanged.
- plan — Failed lookups? → Unchanged: a failed weight lookup logs and shows the empty states (history + "Wykres pojawi się…"); a failed timeline lookup shows the existing "Nie udało się wczytać osi czasu." in the shared empty-state style — roadmap Risk and README decision 4.
- plan — Wording proof states? → Adapt S-46 `capture.mjs` to the slice's states: weight-empty, weight-one, weight-three, weight-success, weight-error, timeline-empty, timeline-full (dose + three weights + nausea); `<main>` and `<body>` text must be identical before/after — orchestrator instruction; failure states need a database fault and are checked by code reading only.
- plan — Phase breakdown? → Approve phases (3 phases: baseline capture; tokens, contrast test and chart; page family restyle + after capture) — Recommended option.

## Plan review

- plan-review — Review mode? → Quick (document + grounding), no sub-agent — plan is small, claims verified directly against code.
- plan-review — F1 `trendChart` lacks a point list for segments → Fix applied: additive `all` array — smallest change, existing callers unaffected.
- plan-review — F2 edge clipping of first/last markers → Fix applied: 8 px vertical / 6 px horizontal inset, `overflow-visible` — keeps pixel-round markers.
- plan-review — F3 EmptyState phase ordering → Fix applied: created in Phase 2 item 6, reused in Phase 3 — removes a "create if not yet" guess.

## Implement

- implement p1 — Exec mode for each phase? → Implement in this context — the unattended orchestrator has no use for the subagent handoff; gates/commit stay here either way.
- implement p1 — Before capture date (Europe/Warsaw): 2026-10-31, from unmodified `src/` (`git status --short src/` empty), 7 states, all accounts deleted.
- implement p1 — Roadmap S-48 flipped planning → in-progress in the working tree only (file had pre-existing uncommitted edits, not staged).
- implement p2 — Weakening check (2.2): light `--chart-axis` set to `oklch(0.7 0.02 205)` → `chart-tokens.repo.test.ts` "(light)" contrast test went red (1 failed | 5 passed); value restored.
- implement p2 — Test fix: plan example "0.4 kg spread" as 80.2–80.6 gives span 3→4 by the even rule; used 80–80.4 (span 2) in the test. Rule unchanged.
- implement p2 — Manual 2.5 not verified (browser-only) → NEEDS HUMAN CHECK below.

## NEEDS HUMAN CHECK

- 2.5 (browser user): open `/weight` with 3 entries at 360 px and 1280 px, light and dark; gridlines quiet, axis labels legible (13 px), markers round, nothing clipped, no horizontal scroll.
- implement p3 — Capture harness fix: the S-46 tag regexes split at a `>` inside a quoted attribute (e.g. `has-[>svg]:px-3` on shell buttons), leaking class text into lines. Made the tag patterns quote-aware and re-captured "before" from the untouched source (src at 356af52, temp checkout restored afterwards), then "after". Text diff: empty over all 7 states (`<main>` and `<body>`).
- implement p3 — Chart HTML check (weight-three, timeline-full): 2 `aria-hidden="true" focusable="false"` SVGs, 3 `<text>` ticks with `fill-chart-axis`, 3 `stroke-chart-grid` lines, 1 `<figcaption>` (text identical via diff).
- implement p3 — Tile markup uses `<div>` + two `<p>` so the first/last lines stay on separate captured lines like the original `<br>`.
- NEEDS HUMAN CHECK 3.5 (browser user): `/weight` at 360 px and ≥860 px, light and dark: form/chart stacked on phone, 5:7 side by side from 860 px; history rows, outline icon buttons, muted open panel look right.
- NEEDS HUMAN CHECK 3.6 (browser user): `/timeline` at 360 px and desktop, light and dark: day headings with rule, round icon badges, bold labels; empty and since-note states match `/weight`.
- NEEDS HUMAN CHECK 3.7 (browser user): Tab to "Popraw ten pomiar" / "Usuń", Enter and Space open/close, focus ring visible.
- NEEDS HUMAN CHECK 3.8 (screen-reader user): chart SVGs skipped; figcaption numbers equal first/last rows.

## Impl review

- impl-review — Review mode and triage → full plan, 0 critical / 0 warnings / 2 observations; F1 (chartTicks on empty input, harmless) and F2 (manual rows pending, already covered by lesson "List every unverifiable manual row…") skipped per the triage rule.
- impl-review — Untracked `baseline/after/*.html` → committed with the slice, as S-46 committed its `baseline/after/*.html` (archive baseline holds html + txt for before/after).
- impl-review — `context/foundation/roadmap.md` has uncommitted edits that pre-date this review (S-48 status flip); left untouched, outside `context/changes/weight-timeline-r2/`.
