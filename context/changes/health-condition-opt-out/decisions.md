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
