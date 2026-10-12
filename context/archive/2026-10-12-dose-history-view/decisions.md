# Decisions — dose-history-view (unattended run)

Scope fixed by the lead: roadmap S-29 (MS-01, FR-003) — the dashboard lists the user's saved doses newest first with the drug and date of each; cycle day, next-dose-due and the meal plan keep coming from the latest dose; only the signed-in user's doses; works with none.

- new — Next step after creating the change folder → `/10x-plan dose-history-view` — default; lead asked for a plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — read-only list, one query, one static component, one copy constant; no schema or policy change (owner-only `doses_select_own` already exists and is proven by `rls_isolation.test.sql`).
- plan — How many doses does the list show, and is there a "show more"? (roadmap Unknown, Block: no) → "⭐ Recommended: the newest 52 doses (one year of weekly doses), no "show more"; when more exist, a muted note says only the newest 52 are shown (Recommended)" — bounds the query and the page; a year covers the S-30/S-31 correction use case; pagination is extra UI with no roadmap ask. Detect overflow by fetching 53 rows.
- plan — Where does the history's Polish wording live? (roadmap Unknown, Block: no) → "⭐ Recommended: a `DOSE_HISTORY_COPY` constant in `src/lib/errors.ts`, pinned in `src/lib/errors.test.ts` (Recommended)" — same pattern as `DOSE_EDIT_COPY` (dose-edit); `errors.ts` and every `src/components/*.astro` are already in the repo-wide English-copy scan scope, so no scan change is needed.
- plan — Does the dashboard derive the latest dose from the history list, or keep its own latest-dose query? → "⭐ Recommended: keep `latestDoseQuery` untouched and add a separate `doseHistoryQuery` with the same ordering (Recommended)" — the roadmap risk says cycle day / meal plan must not change because the list is shown; leaving their input untouched makes that true by construction, at the cost of one extra indexed read.
- plan — What does the list show when the user has no doses? → "⭐ Recommended: always render the history card, with an empty-state line when there are no doses (Recommended)" — the roadmap risk requires it to keep working with none; an explicit empty state is checkable by the smoke test on a fresh account.
- plan — Row date format → full Polish date with year (`toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })`) — derived by the agent: history spans years, so the dashboard's weekday/short-month format would be ambiguous; `timeZone: "UTC"` matches the existing `formatDate` handling of a `YYYY-MM-DD` date.
- plan — Component shape → static `src/components/DoseHistory.astro` (no React island) placed in the dashboard's left column after the next-dose form — derived by the agent: CLAUDE.md "Astro for static content"; the list has no interactivity in S-29.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: query + copy + pure helpers with tests, then component + dashboard + smoke.

FOLLOW-UP: the "Usuń tę dawkę" button still renders only inside the meal-plan card (`showPlan`, needs a weight) — already noted by dose-edit; S-31 replaces it with per-row delete. Out of scope here.
FOLLOW-UP: S-30 / S-31 will add per-row edit and delete to `DoseHistory.astro`; this slice leaves the rows read-only.

- plan-review — How to proceed after the report? → Triage findings, auto-applying every fix — contract says apply every correct fix.
- plan-review — F1 (distinct dates for the 53-dose manual setup) → Fix in plan — low-impact, obvious, avoids a trigger refusal.
- plan-review — F2 (cross-reference comment on both ordering queries) → Fix in plan — smallest scope, protects the row-1 guarantee.
- plan-review — Verdict SOUND; query-error-shows-empty-state and index shape → Accept risk — same as existing page reads; 53 rows per user.

## Implement phase (unattended)

- implement — Phase 1 exec mode → implement in this context — no subagent needed for a small phase; the lead is not interactive.
- implement — Phase 1 commit message → approve as proposed (Recommended) — default.
- implement — Dirty paths at commit (`context/foundation/roadmap.md` already modified before the run) → continue, stage only the planned set (Recommended) — roadmap flip to `in-progress` left unstaged in the worktree for the lead.
- implement — Phase 2 exec mode / commit message → in context / approve as proposed — same reasons.
- implement — Plan-complete review → skip (lead runs review separately) — contract scope.

Manual verification evidence (preview on :4399 against local Supabase, two throwaway accounts, deleted afterwards via `/api/account/delete`):

- 2.6 ticked — three doses POSTed out of order; `/dashboard` rows: Wegovy 5 października 2026, Mounjaro 28 września 2026, Ozempic 21 września 2026; cycle card "Dzień 8" before and after adding the older Mounjaro dose.
- 2.7 ticked — second account's dashboard has no `<ol>` rows and shows "Nie masz jeszcze zapisanych dawek.".
- 2.8 ticked — 52 doses inserted by SQL: 52 `<li>`, no note; 53 doses: 52 `<li>` and "Pokazujemy 52 najnowsze dawki.".
- Deliberate-break check (phase 1): changing the truncation threshold turned `doses.test.ts` red; restored.

NEEDS HUMAN CHECK:

- 1.5 — native Polish speaker: "Historia dawek", "Nie masz jeszcze zapisanych dawek.", "Pokazujemy 52 najnowsze dawki." read naturally.
- 2.9 — browser user: open /dashboard with doses at phone width (~375 px) and desktop width, light and dark mode; the history card sits in the left column under the next-dose form, rows readable, no horizontal scroll.

FOLLOW-UP: `.env`/`.dev.vars` were created in the worktree for the preview (both gitignored); delete if unwanted.

## Impl-review (unattended)

- impl-review — Proceed option after report → Triage findings now (all decided by lead's rule) — no human available.
- impl-review — F1 (query error shows empty state), F2 (ordering guarded by comment only) → SKIPPED — OBSERVATIONs; no same-class entry in lessons.md or other slice reviews; F1 already accepted in plan-review.
- impl-review — Verdict APPROVED, 0 critical, 0 warnings; npm test / lint / astro check / build re-run green.
