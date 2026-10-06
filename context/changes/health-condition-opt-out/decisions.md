# Decisions — health-condition-opt-out (unattended run)

- new — Next step after creating the change folder → `/10x-plan health-condition-opt-out` — default; lead asked for plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — behaviour, label, consent idea, storage and RLS stance are settled by protein-rule-sources.md decision 3 and the lead's constraints; only column name, function shape, precedence and message wording remain.
- plan — What should the new column be called? → "⭐ Recommended: `doctor_advised_different_protein boolean not null default false` (Recommended)" — names the user's statement, not a diagnosis (decision 3: store no diagnosis); default false keeps existing rows and the `handle_new_user` trigger valid.
- plan — How should the opt-out reach the S-12 result type? → "⭐ Recommended: widen `ProteinWithheldReason` to `"low_weight" | "doctor_advised"` and add `proteinTargetForProfile({ weightKg, doctorAdvisedDifferentProtein }, gramsPerKg?)` that returns the opt-out withheld result or delegates to the unchanged `proteinTargetForWeight` (Recommended)" — one result type and one dashboard branch (lead: no parallel code path), and the S-12 function, its signature and tests stay untouched (lead: do not touch the weight guard beyond composing).
- plan — When the opt-out is on AND weight is below 50 kg, which reason wins? → "⭐ Recommended: `doctor_advised` (Recommended)" — both withhold everything; the user's explicit statement is the more specific referral and does not depend on weight; the low-weight message would wrongly imply weight is the only reason.
- plan — What wording should the label, consent statement and withheld message use? → "⭐ Recommended: label verbatim from decision 3; consent and message state only the decided behaviour, avoid apostrophes, exported from protein.ts and pinned in tests (Recommended)" — lead fixed the label and the consent content; lessons.md requires pinned wording; apostrophe-free strings make curl checks byte-exact (S-12 plan-review F1). No clinical figure or CKD target is added.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — three small phases in the repo's DB → logic → API/UI order.

NOTE: roadmap S-13 Risk mentions "allowed conditions are a fixed list that has to change in the database and in the application together (see lessons)". Decision 3 replaced the list with one boolean, so there is no allowed-value set and no CHECK constraint; the lesson "Change SQL check constraints and their TS source together" does not apply. The TS `Profile` type and the SQL column are still added in the same change.

FOLLOW-UP: privacy notice and any data-protection assessment for storing this flag — human/legal (decision 4; lead: no privacy-policy text in this slice).
FOLLOW-UP: the `showWeightPrompt` text "to see your protein goal and meal plan" is shown when weight is unset, even if the opt-out is on (carried from S-12; out of slice scope).

- plan-review — How to proceed after report (triage / save)? → Triage, auto-applied both fixes (Recommended) — both LOW-impact, single obvious fix each.
- plan-review — F1 (curl unchecked-state check ambiguous) → Fix in plan — names aria-checked="false".
- plan-review — F2 (checkbox controlled wiring) → Fix in plan — matches existing dietary checkbox pattern.
- implement — Phase 1 exec mode (delegate or in context)? → Implement in this context — slice is small (3 phases, ~7 files); no subagent overhead needed.
- implement — Phase 1 commit message approval → Approve as proposed (Recommended).
- implement — Dirty roadmap.md was pre-existing (S-13 ready→planning by orchestrator) → flipped to in-progress in the working tree, NOT staged (per skill rule); orchestrator owns that file.
- implement — Verified 1.3 grants: `authenticated`/`anon` have table-default column privileges identical for the new column and `weight`; no column-level difference. Policies unchanged.
- implement — Pre-existing lint errors (unresolved astro:env types) cleared by `npx astro sync` (generated types), not a code change.
- implement — Phase 2/3 exec mode and commit messages → in context; approve as proposed (Recommended).
- implement — Automated evidence (local Supabase + `npm run preview`, throwaway user, deleted afterwards; temp .env/.dev.vars removed): /profile off shows exact label + consent, `aria-checked="false"`; POST flag=1 → SQL true for that user only (1 of 12 rows); dashboard with flag on shows exact message, S-11 notice ("Informational only — not medical advice"), "Remove this dose", and no "Today&apos;s protein goal"/"Meals for today"/`name="nausea"`/`84g`; flag absent → SQL false, 84g + goal + meals return; 45 kg on → doctor message, 45 kg off → low-weight message; invalid value `yes` → redirect with error; account delete → 0 profile rows. Ticked 3.5–3.10.
- implement — Note: /api/profile requires `goal_weight` field present (empty ok) — pre-existing behaviour, form always sends it; not changed.
- implement — Lint needed `npx astro sync` first in this worktree (generated types missing); not a repo change.

NEEDS HUMAN CHECK (browser-only, left unticked):

- 3.11 Browser check at phone width on /profile: label and consent statement read cleanly next to the checkbox; keyboard-toggleable.
- 3.12 Browser check: tick, save, dashboard shows message without gap; untick restores goal and meal list.

FOLLOW-UP: privacy notice / data-protection assessment for the new flag (human/legal), as noted at planning.

- impl-review — Review mode (sub-agents vs. in context)? → In context — 8 source files, ~150 changed lines; no runtime checks (lead verifies runtime).
- impl-review — How to proceed after report? → Triage findings now — lead's triage rule applied.
- impl-review — F1 (stale roadmap S-13 Risk line, OBSERVATION) → Skip — class not in lessons.md or another review.
- impl-review — F2 (weight prompt wording with opt-out on, OBSERVATION) → Skip — class not in lessons.md; already a FOLLOW-UP.
- impl-review — Decision 3 check (no diagnosis, off by default, exact consent statement, own-row only, removed with account, opt-out wins over low-weight guard) → all PASS by code/SQL/test reading; see reviews/impl-review.md.
- impl-review — Re-ran lint / astro check / build / test → all pass (84 tests).

FOLLOW-UP: roadmap S-13 Risk line still describes a fixed condition list; decision 3 replaced it with one boolean (orchestrator owns roadmap.md).
