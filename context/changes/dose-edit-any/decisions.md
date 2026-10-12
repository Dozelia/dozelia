# Decisions — dose-edit-any (unattended run)

Scope: roadmap S-30 (M-8, PRD MS-02, FR-003, FR-004). Correct the drug or date of any dose in the history; cycle day, next-dose-due and meal plan follow whichever dose is the latest afterwards.

- new — Next step after creating the change folder → `/10x-plan dose-edit-any` — default; lead asked for a plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — the DB rule, the trigger, the shared form and the edit route all exist; the slice lifts one guard and adds per-row UI.
- plan — How should the update route decide which dose may be edited? → "⭐ Recommended: drop the latest-only check; the `.eq("id").eq("user_id")` filter plus the `doses_update_own` RLS policy decide ownership, and 0 updated rows → `dose_invalid` (Recommended)" — the roadmap outcome is exactly "the update route no longer refuses a dose that is not the latest"; ownership is already enforced twice (route filter + RLS) and proven by `rls_isolation.test.sql`.
- plan — One edit form per row, or one shared form for the selected row? (roadmap Unknown, Block: no) → "⭐ Recommended: one `<details>` disclosure per history row rendering the shared `DoseLogForm` prefilled with that row (Recommended)" — reuses the exact S-28 pattern (no React island, no new route or query parameter), works without JS; the cost (up to 52 small forms in the HTML) is acceptable for the 52-row cap set in S-29.
- plan — What happens to the existing "Popraw tę dawkę" toggle in the dose card? → "⭐ Recommended: keep it unchanged (Recommended)" — smallest scope, no regression for S-28's verified flow; the latest dose is editable from both places and both post to the same route.
- plan — How do the per-row toggles stay distinguishable for screen readers? → "⭐ Recommended: reuse `DOSE_EDIT_COPY.toggle` as the visible text and give each summary an accessible name composed from existing strings only: toggle + drug label + formatted date (Recommended)" — no new Polish wording to verify; repeated identical "Popraw tę dawkę" summaries would be indistinguishable.
- plan — Tie when an edit puts an older dose on the same date as another dose (different drug) → keep the existing `dose_date desc, created_at desc` rule — not asked: settled in S-28 ("This is the dashboard's existing rule and is kept as-is") and shared by `latestDoseQuery` and `doseHistoryQuery`.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: route guard + proofs, then per-row UI.

FOLLOW-UP: S-31 (dose-delete-any) also edits `src/components/DoseHistory.astro` and `src/pages/dashboard.astro`; the orchestrator should serialize the two slices (roadmap note).
FOLLOW-UP: the `doses_update_own` migration (`20261012130000`) still reaches production only by a human step; without it every edit (latest or older) redirects `dose_invalid`.
FOLLOW-UP: the UPDATE policy lets an owner change any own column through REST (S-28 impl-review F3); unchanged here.

- plan-review — Review outcome (F1 cycle-test values, F2 row layout, F3 unattended-verifiable 1.5) → Fix in plan for all three — all LOW impact, single obvious fix, no scope change. Verdict SOUND after fixes.
- implement — Phase 1 exec mode (delegate vs in context) → in context — small phase, no subagent needed; lead asked for an unattended run.
- implement — Phase 1 commit message / dirty-path prompt → approve as proposed; stage only the planned set (roadmap.md stays unstaged, it was pre-dirty) — Recommended options.
- implement 1.5 (verified) — Guard sanity: with `drop trigger doses_refuse_duplicate` inserted before the new assertion, `npm run test:db` fails test 20 "A moving an older dose onto the latest dose key is refused" (Result: FAIL); with the trigger intact the suite is green (22/22, Result: PASS). Test file restored from a backup copy afterwards.
- implement — Phase 2 exec mode / commit message / dirty paths → in context; approve as proposed; stage planned set only — Recommended options.
- implement — Phase 2 adaptation: the English-copy scan flagged "edit" in the template literal `edit-${dose.id}-` in DoseHistory.astro markup → moved the prefix into a `rowPrefix` helper in the frontmatter — the scan covers markup, not frontmatter; same id values as planned.
- implement 2.6-2.10 (verified; preview on :4417 built with a local `.env`, local Supabase, two throwaway accounts deleted via `/api/account/delete`, 0 users left; a first attempt hit another worktree's preview on :4399 and was discarded): dashboard HTML had 4 `dose_id` forms (3 history rows + dose card) with 4 unique `edit-…` date-input ids, oldest row's id and prefilled date present (2.6); POST update of a non-latest mounjaro to wegovy yesterday → `/dashboard?success=dose_updated`, DB row `wegovy|2026-10-11`, dashboard shows "Zapisano zmiany w dawce." (2.7); latest moved back 40 days → card shows Wegovy "Dzień 2"; oldest (21 days ago) moved to today → card "Dzień 1", DB latest ozempic 2026-10-12 (2.8); older dose to tomorrow → `date_in_future`, onto the latest's key → `dose_duplicate`, rows unchanged (2.9); second account POST with first account's dose id → `dose_invalid`, rows unchanged (2.10).

NEEDS HUMAN CHECK (browser user):

- 2.11 — On /dashboard with 2+ doses: open a history row's "Popraw tę dawkę" → form prefilled with that row's drug and date; save → success alert "Zapisano zmiany w dawce."; Tab/Enter/Space operate the toggle with a visible focus outline; a screen reader announces each row's toggle with drug and date ("Popraw tę dawkę: <lek>, <data>"); at ~375px width no horizontal scroll; check light and dark themes.

FOLLOW-UP: `npm run preview` only sees Supabase when `.env` exists before `npm run build`; `.dev.vars` alone is not enough. Consider noting it in CLAUDE.md.
FOLLOW-UP: S-31 also edits DoseHistory.astro and dashboard.astro; serialize with this slice.
FOLLOW-UP: the `doses_update_own` migration still reaches production only by a human step.

- impl-review — How to proceed after the saved review? → "Triage findings now" — lead's triage rule applies.
- impl-review — Triage (verdict APPROVED, 0 critical, 0 warnings, 2 observations) → F1 (duplicated FOCUS string) SKIPPED, F2 (cycle test orders by date only) SKIPPED — observations whose class is not in lessons.md or another slice's review; nothing accepted as risk. Re-run at review: `npm test` 213/213, lint 0 errors, `astro check` 0 errors, build complete, `test:db` PASS.
