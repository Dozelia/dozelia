# Decisions — nausea-next-to-dose (autonomous run)

Unattended run: no human answered; the Recommended / least-risk option was picked.

- plan — Complexity assessment and question budget → LOW, recommended budget, no further questions — one pure function, one query, one display line; roadmap and S-38 settle the rest.
- plan — What counts as "the days after a dose"? → dose date through the day before the next later dose, capped at 7 days and at today — roadmap Unknown recommends "until next dose, short cap, plain counts".
- plan — Cap value → 7 days — a display window, not a clinical threshold; constant `NAUSEA_WINDOW_DAYS`.
- plan — Two doses on the same date (undefined term "next dose") → next strictly later date; same-date doses share a window — avoids an id/creation-time tiebreak.
- plan — Display form → "Nudności: N dni po dawce" / "Brak zapisanych nudności po dawce" — plain counts, no interpretation.
- plan — Lookup failure → no line shown — never claim "none" on an error.
- plan — Phase structure approval → approved (2 phases) — recommended option.

## Plan review (autonomous)

- plan-review — F1 WARNING: nausea lookup has no upper bound; the 1000-row `max_rows` could silently truncate and show a false "Brak" → fixed: treat >= 1000 rows as failed lookup (no line); corrected the "at most 364 rows" claim.
- plan-review — F2 WARNING: window function must not rely on input order → fixed: stated in contract plus an unsorted-input unit test.
- plan-review — F3 OBSERVATION: smoke assertion placement and "Brak" coverage unspecified → fixed: placed after the "checkbox checked" step, also asserts the older dose's "Brak" line.
- plan-review — Verdict: SOUND after fixes. Grounding 6/6 paths, symbols and line regions ✓, Progress↔Phase ✓. docs/reference/contract-surfaces.md absent, skipped. Manual 2.7 stays browser-only (NEEDS HUMAN CHECK).

## dashboard.astro regions touched (S-37 overlap)

1. Import line for `@/lib/services/nausea` (frontmatter, line ~6).
2. A new block right after the `doseHistoryView(historyData)` line (~68) plus one `let nauseaCounts` next to `let nausea` (~43).
3. The single `<DoseHistory ... />` element (~368): one added prop.

## Implement run (autonomous)

- implement — Exec mode for phases 1 and 2 → implement in this context — unattended run, no subagent needed for a small slice.
- implement — Commit message approval, dirty-path prompt → approved as proposed / stage only the planned set — recommended options.
- implement p1 — Gates: npm test, lint, astro check green; deliberate break (window end `+7` instead of `+6`) turned the cap test red, restored.
- implement p2 — Lessons applied: nausea lookup destructures `error` and logs code and message (eslint-disable no-console like the api routes); a failed or >= 1000-row lookup leaves `nauseaCounts` null (no line).
- implement p2 — Gates: npm test (283), npm run lint, npx astro check, npm run build green; first lint run failed (any-typed rows, console warning), fixed with a typed row array and the repo's eslint-disable comment.
- implement p2 — Smoke: port 4399 was held by another worktree's server, so used `--port 4871 --strictPort` with local Supabase env vars passed inline; `npm run smoke` all steps passed, including the new "dose history shows nausea counts per dose".
- implement p2 — Row 2.5 ticked: the smoke step requests the signed-in `/dashboard` over HTTP against local Supabase and asserts both "Nudności: 1 dzień po dawce" (newer dose) and "Brak zapisanych nudności po dawce" (older dose).
- implement p2 — Row 2.6 NOT ticked: no before/after capture was made; the diff touches only the three listed regions of dashboard.astro, but identical rendering was not verified.
- implement — Denied command (not retried): a chained `ls -a | grep ...; grep -c . .dev.vars .env`; env vars were passed inline instead. Dev server stopped and temp files removed after the smoke run.
- FOLLOW-UP: dashboard.astro: `console.error` for the new lookup follows `src/pages/api/*` pattern; no other follow-up.

## FOLLOW-UP

- FOLLOW-UP: S-40 doctor summary can reuse `nauseaDaysAfterDose` or read `nausea_days` directly.

## Impl review (autonomous)

- impl-review — Verdict APPROVED, 0 critical / 0 warnings / 2 observations → both SKIPPED — no recurring class in lessons.md or other slices' reviews.
- impl-review — Row 2.6 ticked by code review, not by a rendered capture: cycle day, next-dose-due and meal plan derive from `dose` (`latestDoseQuery`) via `doseCycleStatus`; the diff touches only the three planned dashboard.astro regions and not doses.ts, cycle.ts or mealplan.ts. Evidence in reviews/impl-review.md.
- impl-review — Nothing accepted as risk (no external decision pending).

## NEEDS HUMAN CHECK

- 2.7 — browser user: open /dashboard with doses and a saved nausea day; check the new muted line under each history row (spacing, dark mode, narrow width, readable contrast).
