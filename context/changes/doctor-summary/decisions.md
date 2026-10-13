# Decisions — doctor-summary (autonomous run)

Unattended run: no human answered; the Recommended / least-risk option was picked.

- plan — Complexity assessment and question budget → MEDIUM, recommended budget, no further questions — three existing data sources, one new read-only page; roadmap, prior slices and lessons settle the rest.
- plan — Printable page or CSV → printable page only; CSV not built — user decision recorded in the roadmap (CSV parked).
- plan — Where it lives → new protected page `/summary` (`src/pages/summary.astro`) plus a nav link on the dashboard — follows the `/weight` page pattern; no new API route, table or migration.
- plan — Layout of "date order" → three sections (doses, weight entries, nausea days), each newest first — matches the existing dose and weight lists; a merged timeline would need new interleaving rules nobody asked for.
- plan — Row limits → reuse DOSE_HISTORY_LIMIT (52) and WEIGHT_HISTORY_LIMIT (90); nausea days newest 90; each truncation states the cap in Polish — reuse over new numbers; honest about cut-offs.
- plan — Weight change / trend column → not shown; date and weight only — roadmap Open Question 14 (trend wording) is unresolved; facts only, no interpretation.
- plan — Nausea next to each dose → reuse `nauseaDaysAfterDose` and `nauseaCountLabel`/`DOSE_NAUSEA_COPY` unchanged — roadmap S-39 note says S-40 can reuse it.
- plan — Disclaimer → render the existing `MEAL_PLAN_DISCLAIMER` heading and body verbatim; no new clinical wording — task instruction and roadmap risk ("same notice as the meal plan").
- plan — Lookup failures (lessons: log lookup errors) → every query destructures `error`, logs code and message, and its section shows a neutral "could not load" line instead of a false "empty" — never claim "none" on an error.
- plan — Print button → small client script calling `window.print()`; nav, button and topbar hidden with `print:hidden` — smallest way to make "printable" work.
- plan — Phase structure → 2 phases (data + copy + tests; page + nav link + smoke) — recommended option.

## Plan review (autonomous)

- plan-review — F1 smoke step order (existing flow clears nausea and deletes weight before the end) → fix in plan: two summary steps at named points — the only option that can see all the data.
- plan-review — F2 `loadNauseaCounts` start date unspecified → fix in plan: derive from `doses.at(-1)` (newest-first), as the dashboard does.
- plan-review — F3 Print button wiring → fix in plan: listener in `<script>`, no inline handler — follows `dashboard.astro` pattern.
- plan-review — F4 dark-mode printout may print a dark background → accepted risk; tokens-only rule forbids forcing white, already a NEEDS HUMAN CHECK (2.7).

## FOLLOW-UP

- FOLLOW-UP: `MEAL_PLAN_DISCLAIMER.body` says "Ten plan posiłków…", so on the summary page it names a meal plan that is not on the page. The wording is clinical (roadmap Open Question 9), so it is rendered unchanged; a clinician/user should decide on a summary-specific constant.
- FOLLOW-UP: `dashboard.astro` keeps its own copy of the nausea-count lookup block; once the shared helper exists it could call it (not done here: dashboard is out of scope).

## NEEDS HUMAN CHECK

(filled in at implement time)

## Implement (autonomous)

- implement p1 — Exec mode (delegate vs in context) → implemented in this context — small phase, delegation would cost more than it saves; gates, staging, commit stayed here either way.
- implement p1 — ADAPT: `src/lib/summary.repo.test.ts` reads `src/pages/summary.astro`, which only exists in Phase 2; it is committed with Phase 2 so Phase 1 stays green.
- implement p1 — 1.4 verified: changed `loadNauseaCounts` to skip the `>= NAUSEA_QUERY_MAX_ROWS` guard → "returns null when the result may have been cut off" went red; restored via `git checkout`.
- implement p1 — Note: `npm run lint` fails on unrelated files until `npx astro check` has generated the Astro types; it passed after that.
