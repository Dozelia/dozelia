# Decisions — weight-log (autonomous run)

Unattended run: the interview was replaced by the Recommended / least-risk option for each question below.

- plan — Complexity assessment (LOW/MEDIUM/HIGH, question budget) → MEDIUM, recommended budget — one new table plus RLS, one page, three routes, copy; follows the existing dose pattern, so no further questions needed.
- plan — Does a logged weight replace the profile weight field? → No: both stay; profile weight is the starting value and the protein target is untouched — smallest scope; roadmap S-37 settles the single source of truth.
- plan — Same-date entry (undefined term "duplicate") → at most one entry per user per date, enforced by a unique constraint; a second save for the same date is refused with a Polish message and the user corrects through edit — new table has no legacy rows, so a real unique constraint works (unlike the doses trigger) and "previous entry" stays unambiguous.
- plan — "Previous entry" (undefined term) → the entry with the next-older date for the same user; the oldest entry has no change shown — only reading that is deterministic without a tiebreak.
- plan — Where does the log live? → new protected page `/weight`, linked from the dashboard; the dashboard itself is not restructured — S-37 and S-39 edit the dashboard, so this avoids a conflict.
- plan — Weight limits → same 30–300 kg, one decimal as the profile — reuse the existing rule, invent no new clinical or validation limits.
- plan — Correction path → edit and delete per entry, mirroring doses — roadmap Risk requires it.
- plan — History size → newest 90 entries plus one extra row read to compute the change of the last shown row; overflow note shown — mirrors the dose history cap pattern.
- plan — Trend wording → neutral numbers only ("+0,5 kg", "−1,2 kg", "bez zmian", "pierwszy wpis"), no advice, no colour meaning for up/down — roadmap Unknown; no medical content invented.
- plan — Phase structure approval → approved (3 phases) — recommended option.

## FOLLOW-UP

- FOLLOW-UP: the migration reaches production only by a human step (`supabase db push`); the `/weight` page will show an unavailable-state error there until it is applied.
- FOLLOW-UP: S-37 must decide which weight wins when the profile weight and the latest entry disagree; this slice does not touch it.
- FOLLOW-UP: the profile page still takes only a single weight; a link to the log from the profile form is out of scope here.

## NEEDS HUMAN CHECK

(filled in at implementation time; see implement section below)

- plan-review — F1 edit mechanism unspecified (form "reused for create and edit" with no trigger) → Fix in plan: per-row toggle mirroring DoseHistory.astro — follows existing pattern, smallest scope
- plan-review — F2 overflow row semantics (91st row used for change, "first entry" could be mislabelled at the 90-row boundary) → Fix in plan: spec + unit test — removes an undecided tie case
- plan-review — F3 impossible calendar dates (regex only) → Fix in plan: real-date check mapped to existing `date_invalid` — avoids a raw DB error becoming `save_failed`
- plan-review — F4 update onto an occupied date → Fix in plan: `weightSaveErrorCode` used by create and update, covered by unit test
- plan-review — Verdict after fixes: SOUND. Grounding 8/8 paths, symbols ✓, Progress↔Phase consistent, no contract-surfaces.md present.

## Implement (autonomous run)

- implement P1 — Exec mode (delegate or in context) → Delegate to a subagent (Recommended) — keeps context lean; gates and commits stay in the main run.
- implement P1 — Dirty-path prompt (roadmap.md pre-dirty) → Continue, stage only the planned set (Recommended) — roadmap flip left in working tree, not staged.
- implement P1 — Commit message → Approve as proposed (Recommended).
- P1 evidence 1.1: `npx supabase db reset && npm run test:db` → Files=4, Tests=97, PASS (Docker and local Supabase available).
- P1 evidence 1.2: dropped `weight_entries_user_date_key` on the live local DB → uniqueness test 2 red; added an open select policy → isolation tests 10, 17, 26 red; DB reset afterwards. Note: an open UPDATE policy alone stays green because `weight_entries_select_own` also hides A's rows from B's UPDATE (the isolation file's update canary opens select too, as in the doses canaries); the with-check canary covers the WITH CHECK clause.
- P1 evidence 1.3: removed the weight_entries seed insert → cascade tests 4, 5, 8, 12, 20 red; file restored (diff only holds the intended additions).
- P1 evidence 1.4: read the migration and queried `pg_policies`: RLS on, four policies (select/insert/update/delete), all `{authenticated}`, none for anon.
- implement P2 — Exec mode → Delegate (Recommended); commit message → Approve as proposed (Recommended).
- P2 evidence: `npm test` 247 passed; `npm run lint` clean (needs `npx astro sync` first for astro:env types — 22 errors before sync were missing generated types, not code); `npx astro check` 0 errors. Break-check: change calc made float-based and limit +1 → 2 weight tests red; file restored.
- P2 evidence 2.5: dev server (own port 4400; 4321/4399 belong to other worktrees) + scratch script as a signed-up user: POST /api/weights → `/weight?success=weight_saved`; same date again → `error=weight_duplicate`; future date → `weight_date_in_future`; 2026-02-30 → `date_invalid`; 29.9 → `weight_range`; bad delete id → `weight_invalid`. Test account deleted afterwards.
- FOLLOW-UP: `formatWeightChange` renders whole-kg changes as "+1 kg" (formatPlDecimal drops ",0"); acceptable, neutral.
- implement P3 — Exec mode → Delegate (Recommended); commit message → Approve as proposed (Recommended).
- P3 evidence: `npm run lint` clean, `npx astro check` 0 errors (fixed `inputmode` → `inputMode` in WeightLogForm.astro), `npm test` 247 passed, `npm run build` OK.
- P3 evidence 3.3: `BASE_URL=http://localhost:4410 npm run smoke` against `astro dev` with local Supabase → "All smoke steps passed" (6 new weight steps included; account deleted at the end). Run against dev, not the production preview.
- P3 evidence 3.4: unauthenticated `curl -i /weight` → 302 `location: /auth/signin`.
- P3 evidence 3.5: signed-in scratch run with entries 2026-10-01 (83.0) and 2026-10-05 (81.8): page lists 81,8 kg "Zmiana: −1,2 kg" first, then "83 kg … pierwszy wpis". Test account deleted afterwards.
- FOLLOW-UP: whole-kg values render as "83 kg" (formatPlDecimal drops ",0"); acceptable, neutral.
- implement — Roadmap status: roadmap.md was already dirty on entry, so S-36 was flipped to `in-progress` in the working tree only and left unstaged; commit or fold it into the milestone bookkeeping yourself.

## NEEDS HUMAN CHECK

- 3.6 (browser user): open `/weight` signed in, light and dark mode. Check the form + list layout, visible focus outlines on date/kg inputs and the Popraw/Usuń controls, that the edit toggle reveals a prefilled form and saving an earlier date reorders the list, and that no up/down colour meaning appears on the change number.
- Production: apply migration `20261012140000_create_weight_entries.sql` with `supabase db push` before releasing (otherwise `/weight` fails to load entries).
- Smoke ran against `astro dev`, not the production preview; CI runs it against the preview.

## Impl review (autonomous run)

- impl-review — Proceed option (triage now / later / done) → Triage findings now (Recommended) — triage rule supplied by the orchestrator.
- impl-review F1 (WARNING, MEDIUM) → fixed: open-insert and open-delete canaries added to `rls_isolation.test.sql`, plan(48); `npm run test:db` 99 tests PASS.
- impl-review F2–F7 (OBSERVATION) → skipped. F2's class is already in lessons.md (pgTAP canary lesson), so no duplicate lesson was appended; no OBSERVATION matched another slice's review otherwise.
- FOLLOW-UP: `src/pages/weight.astro` shows the empty state when the history query errors (same as dashboard doses); consider an error alert in a shared change.
- FOLLOW-UP: `scripts/smoke.mjs` does not exercise `/api/weights/update`; `weights/delete.ts` reports success for a missing id (as `doses/delete.ts`); entry date has no lower bound.
- Accepted as risk: none.
- Manual rows: 3.6 stays unticked; its exact steps and checker are listed in NEEDS HUMAN CHECK above (browser user). Production migration step is listed there too.
