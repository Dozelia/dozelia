# Decisions — nausea-day-log (autonomous run)

Unattended run: no human answered; the Recommended / least-risk option was picked.

- plan — Complexity assessment and question budget → LOW–MEDIUM, recommended budget, no further questions — one table, one route, one form change; mirrors weight-log.
- plan — Should a saved nausea day pre-select the light plan on a same-day return? → Yes — roadmap Unknown recommends yes.
- plan — Which days can be saved? → only today (server Warsaw date) — roadmap outcome is "nausea today"; avoids client dates and the midnight lesson.
- plan — Row semantics / duplicate (undefined term) → one row per user per date, row = nausea, no row = none; saving twice is a no-op — only reading with no tiebreak.
- plan — What happens to `?nausea=1`? → no longer read; saved day is the single source — avoids two competing sources; dashboard is signed-in only.
- plan — Update policy → none (insert/delete only) — least privilege.
- plan — Phase structure approval → approved (3 phases) — recommended option.

## FOLLOW-UP

- FOLLOW-UP: the migration reaches production only by a human `supabase db push`; until then saving shows an error and the box never persists.
- FOLLOW-UP: S-39 can read `nausea_days` for the days after each dose.

## NEEDS HUMAN CHECK

- 3.6 — browser user: sign in with a dose and profile weight, open /dashboard. Tick "Mam dziś nudności": page reloads with the box ticked and only lighter meals. Check the checkbox focus outline (keyboard Tab) and its look in dark mode; reload to confirm it stays ticked; untick to confirm all phase meals return.

## Plan review (autonomous)

- plan-review — F1 smoke account has no profile weight, so the dashboard shows no plan and no checkbox → fixed in plan (profile save step added to smoke) — otherwise the smoke assertion could never pass.
- plan-review — F2 `todayIso` declared after the `Promise.all` where the lookup is added → fixed in plan (move it above) — the lookup needs it.
- plan-review — F3 no insert-policy canary → fixed in plan — lesson "Prove each pgTAP guard fails when only its own rule is weakened".
- plan-review — F4 unit test cannot prove the route's date source → fixed in plan (reworded to boundary test of `todayInWarsaw` plus review check).
- plan-review — F5 success banner and top-of-page reload after each toggle → accepted risk (same as the earlier GET toggle and the existing banner pattern).

## Implementation (autonomous)

- implement — Per-phase execution mode → implement in this context — slice is small; avoids subagent hand-off cost.
- implement — Commit message approval, dirty-path prompt (roadmap.md pre-dirty) → approve as proposed; stage only the planned set — recommended option; roadmap.md had uncommitted edits before the run, flipped S-38 to in-progress in the working tree and left it unstaged.
- implement — Phase 1 manual 1.3 → ticked — verified via `pg_policies`: RLS on, exactly select/insert/delete policies for `authenticated`, no update policy, none for anon.
- implement — Phase 1 sanity runs (1.2) → run locally against the migration and restored: no PK → uniqueness assertion red; open select policy → select assertions red; open insert check → insert assertion red; cascade seed removed → precondition + survive assertions red. Open delete policy alone stays green: DELETE ... WHERE needs row visibility, so the owner-only select policy hides A's rows from B regardless. The delete clause is therefore only provable together with an open select (canary comment says so); not claimed as an isolated proof.
- implement — pgTAP plan counts → cascade 23, isolation 59 (the plan's `plan(n)` bumps were counted by running).
- implement — Phase 2 manual 2.4 → ticked — verified with a node/curl script against `astro dev` on port 4417 and local Supabase: signed-in POST nausea=1 → 302 `/dashboard?success=nausea_saved`, repeat → same redirect, DB query shows exactly one row for 2026-10-12 (Warsaw date); POST without nausea → `nausea_cleared`, 0 rows; nausea=2 → `nausea_invalid`; unauthenticated POST → `not_signed_in`, nothing written. Test users deleted afterwards.
- implement — Review check: `src/pages/api/nausea.ts` calls `todayInWarsaw(new Date())` and reads no date from the form.
- implement — Phase 3 gates → ticked 3.1-3.4 — `npm run lint`, `npx astro check` (0 errors), `npm test` (259 passed), `npm run build` all green; `npm run smoke` against `astro dev` on port 4417 with local Supabase: all steps PASS including the new profile/nausea steps and account deletion; unauthenticated POST /api/nausea → `/dashboard?error=not_signed_in`, no row.
- implement — Phase 3 manual 3.5 → ticked — curl script, signed-in user with a dose and profile weight: before saving the dashboard lists 10 meals, checkbox unchecked; after POST nausea=1 it lists 5, all `nausea_friendly`, checkbox `checked`; after clearing 10 meals again, unchecked.
- implement — 3.6 left unticked → browser-only; listed under NEEDS HUMAN CHECK.
- implement — Note: `npm run build` while `astro dev` runs made the dev server return 500 until restarted (tooling only, not an app bug). `.dev.vars` (gitignored) created with local Supabase keys for the run.

## Implementation review (autonomous)

- impl-review — Triage how: per rule in run brief, no questions → F1 (WARNING, LOW) fixed: roadmap S-38 set to done; F2, F3 (OBSERVATIONs) skipped — no matching class in lessons.md or other slice reviews.
- impl-review — Gates re-run → lint, astro check, test (259), build, test:db all green.
- impl-review — Accepted risks → none (nothing depends on an external decision beyond the FOLLOW-UP production `supabase db push` above).
- impl-review — Manual 3.6 remains unticked → see NEEDS HUMAN CHECK above (browser user: exact steps listed there).
