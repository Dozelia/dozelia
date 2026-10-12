# Decisions — dose-duplicate-guard (unattended run)

- new — Next step after creating the change folder → `/10x-plan dose-duplicate-guard` — default; lead asked for a plan.
- plan — Does the complexity assessment (MEDIUM, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — one table, one route, one catalogue entry, but a production-data constraint on the migration.
- plan — How should the database refuse a duplicate without failing on, or changing, existing duplicate rows? → "⭐ Recommended: BEFORE INSERT/UPDATE trigger with a per-key advisory lock, plus a plain (non-unique) lookup index (Recommended)" — a unique index or constraint fails to build when production already has duplicates and Postgres has no NOT VALID unique constraint; a "legacy" flag column would rewrite existing health rows; the trigger checks only new writes, and the advisory lock stops a double-click race.
- plan — What happens to duplicate rows that may already exist in production? → "⭐ Recommended: leave them untouched; ship a read-only count query and record the handling as FOLLOW-UP (Recommended)" — the roadmap Unknown ("keep one, ask the user") has no owner or decision, and the lead's rule says not to touch existing rows when no safe handling is derivable.
- plan — Should the rule also cover updates of drug/date? → "⭐ Recommended: yes, the same trigger fires on UPDATE OF user_id, drug, dose_date (Recommended)" — the roadmap says S-28 reuses this rule; today no update policy exists, so users cannot reach it yet and nothing else changes.
- plan — Which error code and Polish wording? → "⭐ Recommended: new catalogue code `dose_duplicate` = "Dawka tego leku z tą datą jest już zapisana." mapped from SQLSTATE 23505 via a pinned helper (Recommended)" — follows the one-catalogue rule and the `authErrorCode` mapping pattern; wording is UI copy, not clinical content.
- plan — Trigger function security → SECURITY INVOKER with `search_path = ''` — derived by the agent: under RLS a user's lookup sees only their own rows, so inserting with another account's user_id gets 42501 from RLS, never a 23505 that would reveal another account's dose.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: database rule + tests, then route mapping + catalogue.

FOLLOW-UP: production handling of pre-existing duplicate doses (same user, drug and date). Before or after applying the migration, a human runs the read-only aggregate count in plan.md "Migration Notes" against production. If the count is non-zero, the product owner decides between "keep one" and "ask the user"; the guard ships without deleting or changing those rows.
FOLLOW-UP: the migration reaches production only by a human step (roadmap Baseline notes an earlier migration still not applied there); applying this one is not part of this slice's automated run.

- plan-review — F1 lock key depends on DateStyle → fixed: use to_char(dose_date,'YYYY-MM-DD') — cheap, removes a session-dependent edge.
- plan-review — F2 human-only manual rows 2.9/2.10 → fixed: note added to hand them off under NEEDS HUMAN CHECK — follows lessons.md.
- plan-review — F3 concurrency only manually tested (row 2.7) → accepted risk — pgTAP cannot race; parallel curl covers it.
- implement — Phase 1 exec mode → "Implement in this context" — small slice; no Recommended label on delegation worth the handoff cost, least risk is to see edits directly.
- implement — roadmap.md already dirty before run → flipped S-27 to in-progress in working tree, NOT staged (per skill).
- implement — Phase 1 manual 1.5 (local duplicate count) → verified by agent: local DB `duplicate_groups=0, extra_rows=0`; production run remains the human FOLLOW-UP. Ticked with this evidence.
- implement — Phase 1 gate evidence: `npx supabase migration up` applied; trigger present; `npm run test:db` PASS (54 tests); rolled-back check over 2 legacy duplicates kept both rows and refused a third with 23505; lint needed `npx astro sync` first (generated types missing in fresh worktree), then clean.
- implement — Phase 1 dirty paths (roadmap.md pre-dirty) → "Continue — stage only the planned set (Recommended)".
- implement — Phase 1 commit message → "Approve as proposed (Recommended)".
- implement — Phase 2 exec mode → "Implement in this context (carried forward)" — same reason as phase 1.
- implement — Phase 2 gate evidence: `npm test` 200 pass; lint clean; `astro check` 0 errors; `npm run build` ok; `npm run test:db` PASS.
- implement — Manual 2.6/2.7/2.8 verified by agent via `npm run preview` (port 4399, local Supabase, throwaway account, deleted afterwards via /api/account/delete): dose1 → `?success=1`; same drug+date → `/dashboard?error=dose_duplicate` and dashboard HTML contains the Polish message; mounjaro same day → `?success=1`; 6 parallel POSTs same key → exactly 1 `?success=1`, 5 `?error=dose_duplicate` (so exactly one row). Ticked with this evidence. (Row count after the account deletion could not be queried, the cascade removed it; the redirect counts are the evidence for "one dose remains".)

- impl-review — How to proceed after the saved report? → "Triage findings now" — the lead's run requires triage; no option was labelled Recommended, so the smallest complete path was chosen.
- impl-review — F1 (WARNING, LOW) unchanged-key update of a legacy duplicate refused → fixed: forward migration `20261012120000_doses_refuse_duplicate_skip_unchanged_key.sql` that skips the check when the key is unchanged, plus a pgTAP assertion. Reproduced the failure in psql before the fix; `npm run test:db` PASS (55) after.
- impl-review — F2 (OBSERVATION) every 23505 maps to dose_duplicate → skipped: no same class in lessons.md or other reviews.
- impl-review — F3 (OBSERVATION) index built without CONCURRENTLY → skipped: same reason; the table is small and migrations run in a transaction.
- impl-review — roadmap.md S-27 status edit (in-progress) left uncommitted by implement → committed with the review fixes, as the lead instructed.

## NEEDS HUMAN CHECK

- 2.9 (browser user): sign in, save an Ozempic dose for a date, submit the dose form again with the same drug and date; the dashboard error alert must show "Dawka tego leku z tą datą jest już zapisana."
- 2.10 (native Polish speaker): confirm the wording "Dawka tego leku z tą datą jest już zapisana." reads naturally.
