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
- implement — Phase 1 exec mode (delegate vs in-context) → in context — small slice, unattended; subagent adds no value
- implement — Phase 1 commit message approval → approve as proposed (Recommended) — default
- implement — Phase 2 exec mode / commit message approval → in context / approve as proposed (Recommended) — small slice, unattended.
- implement — verified 2.5 (50 kg): curl /dashboard on `npm run preview` (local Supabase, throwaway confirmed user, dose today) → contains `60g`, "1.2 g of protein per kg", both source URLs, S-11 notice, `Today&apos;s protein goal`, nausea input, "Meals for today", "Remove this dose"; no low-weight message.
- implement — verified 2.6 (45 kg): whitespace-collapsed HTML contains the exact low-weight message and S-11 notice and "Remove this dose"; no `60g`, no "Meals for today", no `name="nausea"`, no source URLs, no protein card heading.
- implement — local preview needed `.env` + `.dev.vars` (as in CI) and a rebuild; both gitignored files were created temporarily and deleted afterwards. Form POSTs via curl need an `Origin` header (Astro CSRF check).
- implement — roadmap.md had pre-existing uncommitted edits before this run; S-12 table status flipped to in-progress in the working tree but NOT staged or committed.

- impl-review — Run sub-agents for drift/safety? → reviewed in context — 2 source files changed (protein.ts, dashboard.astro); same reasoning as plan-review.
- impl-review — How to proceed after saving the report? → Triage findings now — required by the lead's triage rule.
- impl-review — F1/F2/F3 (OBSERVATION, LOW) → SKIPPED — no matching class in lessons.md or other slices' reviews; no CRITICAL or WARNING findings, nothing accepted as risk.
- impl-review — re-ran `npm test` (73 passed), `npm run lint`, `npx astro check` (0/0/0), `npm run build` — all pass.
- impl-review — S-12 decision checks: 49.9 kg withheld and 50 kg → 60 g, not capped (unit tests); the 2.0 g/kg bound is floored (50.3 kg @ 2.5 → 100 g) and exactly 2.0 is not capped (unit tests); a user below 50 kg can still log and remove doses (code read: dose APIs ignore weight, both forms render outside the goal branch) plus the 2.6 curl at 45 kg from implement.
- impl-review — a fresh curl re-check at exactly 49.9 kg was not run: writing the temporary gitignored `.env`/`.dev.vars` was denied by the permission policy, so the preview had no Supabase config. The boundary is covered by unit tests.

NEEDS HUMAN CHECK:

- 2.7 Browser visual check at phone width of the withheld message box (no empty gap where card and meal list were).
- 2.8 Browser check: a 50 kg user sees the same dashboard as before this change.
- Optional: dashboard at exactly 49.9 kg (withheld) on a local preview; covered by unit tests, end-to-end checked only at 45 kg.
