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
