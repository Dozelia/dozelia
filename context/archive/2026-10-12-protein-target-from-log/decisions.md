# Decisions — protein-target-from-log (autonomous run)

Unattended run: the interview was replaced by the Recommended / least-risk option for each question.

- plan — Complexity assessment → LOW, recommended budget (0 extra questions) — one pure helper, one query, three small dashboard edits; every material decision is fixed by the roadmap outcome and the S-36 follow-up.
- plan — Source of truth when profile weight and latest log entry disagree → latest log entry (newest `entry_date`) wins; `profiles.weight` is only the fallback when the user has no entries; neither is ever written to the other — the roadmap outcome says the target "reads the latest weight entry", the log is the history the user maintains, and no migration or sync is needed (smallest scope, reversible).
- plan — "Latest" (undefined term) → newest `entry_date`, not newest `created_at`: a backfilled older date never replaces a more recent weight. `(user_id, entry_date)` is unique and future dates are refused on write, so there is no tie and no future entry — a reading with no tiebreak.
- plan — Deleting or editing the latest entry → the target follows automatically (next-newest entry, or the profile weight when none is left); computed on every dashboard load, nothing stored — no stale copy to drift.
- plan — Limits → unchanged: `PROTEIN_RULE`, `PROTEIN_GUARD`, `proteinTargetForWeight`, `proteinTargetForProfile` are not edited; only the weight passed in changes — roadmap Risk and the lead's instruction (clinical thresholds).
- plan — Show where the weight comes from → the existing "g per kg (X kg)" line gets the entry date when the weight comes from the log — otherwise a user who edits the profile weight sees no change and cannot tell why; no new clinical content.
- plan — Profile form → untouched; no write from log to profile — out of scope; recorded as FOLLOW-UP.
- plan — Dashboard regions (S-39 collision) → three narrow regions only, listed in plan.md — keeps merge conflicts with S-39 to a minimum.
- plan — Phase structure approval → approved (2 phases) — recommended option.
- plan-review — F1 stale log weight shown without year → add year when entry is from a previous year (todayIso param), no staleness cut-off → no cut-off is defined by PRD/roadmap, so no invented rule; the year makes age visible.
- plan-review — Next step after the report → triage findings, applied F1 fix directly → autonomous contract.

- implement — Per-phase execution mode → implemented in this context rather than delegated — ~140 lines across 5 files; a subagent would cost more than it saves. Both phases ran in one run as instructed.
- implement — Roadmap sync → S-37 flipped `planning` → `in-progress` in the working tree; roadmap.md was already dirty on entry (orchestrator edit), so it is not staged in the slice commits.
- implement — Lint failed on first run (generated Astro types missing in this worktree) → ran `npx astro sync`, lint then 0 errors; no config changed.
- implement — Verification: lint, `astro check` (0 errors), `npm test` (270 pass), `npm run build`, `npm run smoke` all green. `astro dev` exited before ready in this sandbox, so manual rows were verified against `astro preview` on port 4391 with local Supabase (temporary gitignored `.env`/`.dev.vars`).
- implement — Manual 2.6/2.7 evidence (curl, signed-in fresh account, deleted by the script): profile 80 no log → "(80 kg)" 96 g; + log 70 kg → "(70 kg, wpis z 12 października)" 84 g; + older 90 kg entry → unchanged; delete 70 → "(90 kg, wpis z 8 października)" 108 g; delete 90 → "(80 kg)" 96 g; log 49.9 → low-weight message, no goal; opt-out on → doctor-advised message.
- implement — Prettier reflowed the `Promise.all` destructuring in dashboard.astro (still inside region 1); no other region touched.
- implement — Cleanup blocked → a permission prompt was denied for stopping the preview server (port 4391) and deleting the gitignored `.env`/`.dev.vars`; they are left in place (ignored by git) for the orchestrator to remove.

## FOLLOW-UP

- FOLLOW-UP: the profile page "Weight" field now only matters until the first log entry; its label could say so (wording change, separate user-approved slice).
- FOLLOW-UP: `weight_entries` migration reaches production only by a human step; until then the dashboard falls back to the profile weight (the new query fails softly).

- impl-review — Next step after the report (triage now / later / done) → triage now, autonomous — contract.
- impl-review — F1 (OBSERVATION, dropped lookup error) → recorded as a lesson, code unchanged — same class as dose-edit impl-review F1; the observation rule says record when the class repeats, and the plan's fail-soft fallback is deliberate.
- impl-review — Record as lesson → "Fix the code too?" → No, lesson only — smallest scope; OBSERVATION.
- impl-review — Clinical limits verified byte-unchanged by diff and 270 passing tests (see reviews/impl-review.md). No finding needed an external-decision risk acceptance.
- impl-review — Leftover from the implement run: gitignored `.env`/`.dev.vars` were not present in `git status`; the preview server on port 4391 was not touched (no servers started or stopped in this run). If it still runs, the orchestrator should stop it.

## NEEDS HUMAN CHECK

- 2.8 — Protein card line wrapping. Who: browser user. Steps: run the app with local Supabase, sign in with a user that has a dose, a profile weight, and a weight log entry dated in a previous year (e.g. via `/weight`). Open `/dashboard` at about 360 px width (devtools device mode) and at desktop width. Expect the basis line "1,2 g białka na kg Twojej masy ciała (82,5 kg, wpis z 12 października 2025)." to wrap inside the card with no overflow or clipping, in light and dark mode.
