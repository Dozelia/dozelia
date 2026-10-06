# Decisions — protein-rule-sourced (unattended run)

- plan — Does the complexity assessment (LOW, 3 questions) match expectations? → "⭐ Recommended: 3 questions (Recommended)" — the rule, its value and its source are settled by `context/foundation/protein-rule-sources.md` and the lead's constraints; only code placement and UI wording remain.
- plan — Where should the rule and its source live in code? → "⭐ Recommended: New `src/lib/services/protein.ts` holding the rule constant (g/kg + source + RDA context) and `proteinGoalForWeight` (Recommended)" — one reviewed place S-12 can import and add guards next to; mirrors the `DRUG_CYCLE_RULES` `{ label, url }` source pattern in `src/lib/drugs.ts`; the meal-phase placeholder rule stays in `mealplan.ts`.
- plan — What should the UI say next to the goal? → "⭐ Recommended: Rule line + source link + Polish RDA context + 'general guidance, not reviewed by a dietitian' + adjusted-weight limitation (Recommended)" — every figure comes from protein-rule-sources.md (1.2 g/kg, 0.83 g/kg); the limitation sentence is lifted from the same file's "Known limitation" and adds no figure. The 1.2–1.6 / 2.0 range figures are deliberately not shown (lead listed only 1.2 and 0.83; 2.0 belongs to S-12).
- plan — How should the RDA context be shown? → "⭐ Recommended: One sentence 'For comparison, the Polish adult RDA is 0.83 g/kg' with a link to NIZP PZH-PIB (Recommended)" — lead asked for the RDA as context; a link keeps it verifiable like the main rule.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two small phases: rule module + tests, then dashboard UI.

FOLLOW-UP: `src/lib/services/mealplan.ts` placeholder `MEAL_PHASE_RULES` (20 g per meal) is still unsourced — already tracked as roadmap Open Question 4; not touched here.

## plan-review

- plan-review — F1 curl whitespace check → FIXED in plan.md — avoids false failure on Prettier-wrapped sentences.
- plan-review — F2 adjusted-weight wording → ACCEPTED — lifted from protein-rule-sources.md Known limitation; no figure added.

## implement

- implement — Exec mode (delegate vs in context) → in context — change is two small phases; no subagent needed.
- implement — Manual confirmation gate per phase → not paused (unattended contract); verified myself by curl against `npm run preview` (port 4399) with local Supabase, throwaway user: weight 82.5 + ozempic dose today.
- 1.6 verified: dashboard shows `99g` for 82.5 kg (= Math.round(82.5*1.2), same as before; also pinned by protein.test.ts).
- 2.6 verified: whitespace-collapsed HTML contains `99g`, "per kg", "1.2 g of protein", PMC12264624 URL, pzh.gov.pl URL, "0.83", "general guidance from published sources", "not been reviewed by a dietitian", `noopener`.
- 2.7 verified: user without weight sees only the existing "update your profile to see your protein goal" prompt; no protein card, no "reviewed by a dietitian" text.
- implement — `npm run dev` exits immediately in this sandbox ("Dev server process exited before becoming ready"), so used `npm run preview` instead.
- Roadmap S-10 flipped to in-progress in the working tree; roadmap.md was already dirty before this run (pre-existing edits), so it is NOT in my commits.

NEEDS HUMAN CHECK:

- 2.8 Browser visual check: protein card reads cleanly at phone width and both source links open in a new tab.

## impl-review

- impl-review — How would you like to proceed? → Triage findings now — unattended contract; the lead's triage rule applies.
- impl-review — F1 (OBSERVATION, no automated check pins the disclaimer text) → Record as lesson — the same class appears in meal-plan-dietitian-notice impl-review F2; lead rule: a recurring observation is recorded with /10x-lesson.
- impl-review — Approve this lesson entry? → Approve — Context/Problem come from the finding; Rule/Applies-to were written to match the existing lessons.
- impl-review — Lesson saved. Also apply the fix to the current code? → No — lesson only — no option was labelled Recommended; smallest scope, and the lead's rule says to record recurring observations, not fix them.
- impl-review — Clinical statement audit: every statement in the protein card and in the `protein.ts` comment is supported by context/foundation/protein-rule-sources.md (rule §1, Known limitation §2, sources 1 and 4, header disclaimer). No unsupported figure found.
- impl-review — No items accepted as risk; no external decision needed.
- impl-review — roadmap.md S-10 `in-progress` edit is still uncommitted in the working tree (implement step); left for the orchestrator, not committed here.
