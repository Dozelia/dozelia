# Decisions — protein-target-guard (unattended run)

- new — Next step after creating the change folder → `/10x-plan protein-target-guard` — default; lead asked for plan.
- plan — Does the complexity assessment (LOW, 3 questions) match expectations? → "⭐ Recommended: 3 questions (Recommended)" — thresholds, placement and scope are settled by protein-rule-sources.md "Decisions for S-12 and S-13" and the lead's constraints; only result shape, withheld layout and wording remain.
- plan — What shape should the guard's result take? → "⭐ Recommended: discriminated union `{ kind: "goal", grams, capped } | { kind: "withheld", reason: "low_weight", message }` (Recommended)" — the lead asked for a result type S-13 can extend with a second reason; widening the `reason` union does not change the dashboard branch.
- plan — What should the dashboard show when the target is withheld? → "⭐ Recommended: keep the S-11 notice, replace the protein card with the message, hide the nausea toggle, meal-phase label and meal list; keep cycle card and dose forms (Recommended)" — decision 1 says no protein goal and no protein-based meal list; S-11 requires its notice in every meal-plan state; the nausea toggle only filters the hidden list.
- plan — What wording should the withheld message and cap note use? → "⭐ Recommended: plain referral stating only the decided behaviour, as exported constants pinned in tests (Recommended)" — lead asked for "a plain message to talk to a doctor or dietitian"; lessons.md requires pinned wording; no clinical figure beyond 50 kg / 2.0 g/kg is added.
- plan — How to enforce the 2.0 g/kg bound? → `min(round(w × rate), floor(w × 2.0))` — `round(w × 2.0)` can exceed the bound for one-decimal weights (50.3 kg → 101 g); derived by the agent, not a user decision.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two small phases: rule module + tests, then dashboard.

FOLLOW-UP: the existing `showWeightPrompt` text "to see your protein goal and meal plan" stays accurate only for users ≥ 50 kg; not changed here (out of slice scope, and the prompt appears only when weight is unset).

- plan-review — F1 (WARNING): curl assertions unreliable (apostrophe in message is HTML-escaped; message contains "protein goal" so a "no protein goal" grep self-fails) → Fix in plan: reword message to "do not", assert on the "Today's protein goal" heading — smallest change, keeps pinned-wording lesson intact.
- plan-review — F2 (WARNING): `proteinTarget` was gated on `mealPhase`, leaving a null target reachable in the template → Fix in plan: compute whenever `showPlan && weight !== null`, filter meals only for goal + mealPhase — safer and type-checks.
- plan-review — F3 (OBSERVATION): cap-note render path unreachable with live 1.2 g/kg rule, covered by unit test only → Accept risk — required by decision 2, no cheap way to exercise it in the UI.
- plan-review — Deep-mode sub-agent skipped; riskiest claims (paths, line ranges, callers of proteinGoalForWeight, weight validation) checked directly by grep/read — blast radius is one file.
