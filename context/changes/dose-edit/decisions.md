# Decisions — dose-edit (unattended run)

Scope fixed by the lead (roadmap S-28 Unknowns, Recommended): edit the latest dose only (the one the dashboard shows); edit drug and date; refuse a future date and a duplicate with the same rules as a new dose; owner-only UPDATE RLS policy with WITH CHECK; isolation test extended (another account's update changes 0 rows) with a canary; prove an edit that changes which dose is the latest still yields a correct cycle day; new Polish wording in the existing copy catalogue, covered by the English-string scan; `todayInWarsaw` for dates.

- new — Next step after creating the change folder → `/10x-plan dose-edit` — default; lead asked for a plan.
- plan — Does the complexity assessment (MEDIUM, 5 questions) match expectations? → "⭐ Recommended: 5 questions (Recommended)" — one table policy, one route, one form reuse, one catalogue change, scope already fixed by the lead.
- plan — How is "edit the latest dose only" enforced? → "⭐ Recommended: in the route, the submitted dose_id must equal the id the dashboard's latest-dose query returns; otherwise refuse (Recommended)" — the dashboard only offers the latest dose, but a stale tab or a hand-crafted POST could target an older one; a server check makes the decided scope real at no schema cost.
- plan — Which message when the dose is not (or no longer) the latest, or is not found? → "⭐ Recommended: reuse the existing catalogue code `dose_invalid` ("Nieprawidłowy wpis dawki.") (Recommended)" — no new wording needed for a rare stale-tab path; avoids inventing more copy that needs a native-speaker check.
- plan — Where does the new Polish wording live so the English-string scan covers it? → "⭐ Recommended: in `src/lib/errors.ts` (the existing catalogue): `SUCCESS_MESSAGES` + `successMessage()` and a `DOSE_EDIT_COPY` constant, and add `src/lib/errors.ts` to the repo-wide copy scan scope (Recommended)" — the catalogue is the only existing copy module; the scan currently skips it (checked: `findEnglishCopy` returns no findings on today's `errors.ts`, so adding it to the scope is green from the start).
- plan — How is the cycle day after a "latest-changing" edit proven? → "⭐ Recommended: one shared `latestDose` query helper used by the dashboard and the route, a pgTAP assertion that after the edit the dashboard ordering returns the other dose, a `doseCycleStatus` unit case for that dose, and a preview curl that reads "Dzień N" from the dashboard (Recommended)" — the cycle day is a pure function of the latest dose; proving the ordering in SQL and the arithmetic in TS covers both halves, the curl ties them together.
- plan — Route shape for the edit → `POST /api/doses/update` with `dose_id`, `drug`, `dose_date` (form POST + redirect) — derived by the agent: mirrors `POST /api/doses/delete`; forms without JS, no PATCH from HTML forms.
- plan — Form UI → reuse `DoseLogForm.astro` (new optional props: `action`, `doseId`, `defaultDate`, `idPrefix`) inside a `<details>` disclosure in the dose card — derived by the agent: one shared dose form already exists (roadmap Baseline); `<details>` needs no React island; `idPrefix` avoids a duplicate `id="dose_date"` when the edit form and the next-dose form render on the same page.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: database policy + tests, then route + UI + copy.

FOLLOW-UP: the "Usuń tę dawkę" (delete) button renders only inside the meal-plan card (`showPlan`, which needs a weight), so a user without a weight cannot delete a dose; the edit control in this slice sits in the dose card and is not affected. Out of scope.
FOLLOW-UP: editing older (non-latest) doses needs a dose history (roadmap Open Question 11).
FOLLOW-UP: the migration reaches production only by a human step; applying it is not part of this slice's automated run.

- plan-review — F1 WITH CHECK canary vacuous next to the existing open-update canary → Fix in plan (Recommended, single fix) — isolate the new canary before the existing one; keeps the WITH CHECK proof real.
- plan-review — F2 taper.astro repeats the latest-dose query → Fix in plan (Recommended, single fix) — one source for "latest", same ordering, no behaviour change.
- plan-review — Triage prompt "Triage findings" → Triage findings — auto-answered, applied all fixes.
- implement — Phase 1 exec mode → Delegate to a subagent (Recommended) — default for lean context.
- implement — Roadmap flip: roadmap.md already dirty before entry (S-28 was `planning`); set to `in-progress` in working tree, NOT staged (left for the lead).
- implement — Phase 1 manual 1.4 (canary sanity) verified, ticked: changed new canary `with check (true)` to `with check (auth.uid() = user_id)` → `npm run test:db` red (rls_isolation "Failed 6/28", RLS violation in canary step); restored → PASS (67 tests).
- implement — Phase 1 note: `npm run lint` needs `npx astro sync` in a fresh worktree (else 22 unresolved-type errors); after sync lint is clean. New WITH CHECK canary also needs a temporary open SELECT policy (Postgres applies SELECT policies to updated rows), dropped in the same block.
- implement — Phase 1 commit message → approved as proposed (Recommended).
- implement — Phase 2 exec mode → Delegate to a subagent (Recommended)
- implement — Phase 2 gates: npm test 204 pass, lint clean, astro check 0 errors, build ok, test:db PASS (67).
- implement — Phase 2 manual 2.6–2.9 verified via `npm run preview` (local Supabase, .env temporary, removed) + curl with two throwaway admin-created accounts, both deleted via /api/account/delete (0 left): latest edit → `?success=dose_updated`, dashboard shows "Zapisano zmiany w dawce." + Wegovy + "Popraw tę dawkę"; future date → `date_in_future`; duplicate → `dose_duplicate`; non-latest id → `dose_invalid`; DB rows unchanged after each; second account's POST with first's id → `dose_invalid`, row unchanged; moving the latest dose 20 days back made the dashboard show the ozempic dose (logged 8 days earlier) as "Dzień 9", matching doseCycleStatus.
- implement — Phase 2 commit message → approved as proposed (Recommended).

- impl-review — How to proceed after the review is saved? → Triage findings now — auto-answered per lead's triage rule (no option labelled Recommended).
- impl-review — F1 latest-dose lookup error ignored (WARNING, LOW) → Fix now — lead rule: fix WARNING with LOW/MEDIUM impact; logs and redirects `save_failed`.
- impl-review — F2 42501 assertion does not prove the migration's WITH CHECK (OBSERVATION) → Record as lesson — same class in rls-isolation-proof plan-review F1, account-deletion-cascade-proof impl-review F3, dose-edit plan-review F1.
- impl-review — F2 lesson: "Approve this entry?" → Approve — Rule/Applies-to written from the recurring pattern.
- impl-review — F2 "Lesson saved. Also apply the fix to the current code?" → No — lesson only — no option Recommended; smallest scope, the outcome (owner cannot re-assign a dose) is still protected by doses_select_own + WITH CHECK.
- impl-review — F3 latest-only is an app guard; owner may update any own column via REST (OBSERVATION) → Skip — no matching class in lessons.md or other reviews.
- impl-review — F4 disclosure cue / form accessible names (OBSERVATION) → Skip — no matching class; added to NEEDS HUMAN CHECK 2.10.
- impl-review — F5 unit test re-implements ordering (OBSERVATION) → Skip — no matching class; real ordering proven in pgTAP.
- impl-review — Roadmap S-28 status edit left uncommitted by implement (`in-progress`) → committed as-is with the review — lead asked to commit it; closing to `done` belongs to archive/lead.

FOLLOW-UP: the doses UPDATE policy allows an owner to change any own column (e.g. `created_at`, which breaks the latest-dose tiebreak) through the REST API; a column-level `grant update (drug, dose_date)` would narrow it (impl-review F3).

## NEEDS HUMAN CHECK

- 2.10 (browser user): sign in, open dashboard, click "Popraw tę dawkę" → form is prefilled with the latest dose's drug and date; change the date, "Zapisz zmiany" → success alert "Zapisano zmiany w dawce."; check keyboard focus on the summary/form and layout at phone width (~375px). Also check (impl-review F4): the summary shows a visible open/closed cue (flex summary drops the native marker), a screen reader can tell the edit form from the next-dose form, and after a refused edit (e.g. future date) the error is understandable with the disclosure closed.
- 2.11 (native Polish speaker): confirm the strings "Popraw tę dawkę", "Zapisz zmiany", "Zapisano zmiany w dawce." (src/lib/errors.ts SUCCESS_MESSAGES / DOSE_EDIT_COPY).

FOLLOW-UP: the migration 20261012130000_doses_update_own.sql was applied to the shared local DB only; production needs a human `supabase db push`/apply step.
FOLLOW-UP: fresh worktrees need `npx astro sync` before `npm run lint` is clean.
