# Decisions — meal-plan-dietitian-notice (unattended run)

- plan — Does the complexity assessment (LOW, 2 questions) match expectations? → "⭐ Recommended: 2 questions (Recommended)" — single-file wording/placement change, settled by roadmap S-11 and PRD Non-Goals.
- plan — What should the meal-plan notice say? → "⭐ Recommended: Extend the existing notice with the PRD Non-Goal sentence (Recommended)" — wording is lifted from PRD `## Non-Goals` ("nie zastępuje porady dietetyka ani lekarza"), so no new medical content is invented; keeps the already-true "not reviewed by a dietitian" sentence.
- plan — Where should the notice sit in the meal plan? → "⭐ Recommended: One notice at the top of the meal-plan block (Recommended)" — one notice above the protein goal covers the goal, the nausea toggle and every meal-list state (with meals, empty, nausea on) without adding a second box (roadmap risk: clutter).
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — one phase is enough for a single-template change.

FOLLOW-UP: roadmap M-3 "Starting point" says neither dashboard notice mentions a dietitian, but the meal-plan notice at `src/pages/dashboard.astro:205-206` already says "have not been reviewed by a dietitian" — the roadmap text is slightly stale; the actual gap is the missing "does not replace a dietitian or doctor" statement.

- plan-review — F1 grep criterion fragile to prettier line wrapping → fix applied (whitespace-normalised grep) — avoids false failure of 1.5.
- plan-review — F2 plan dropped existing "Follow your prescriber's and dietitian's guidance" sentence → kept it in the notice text (safer option) — removing existing safety wording is out of scope.
- plan-review — Overall verdict SOUND after fixes; no triage questions needed beyond these.
