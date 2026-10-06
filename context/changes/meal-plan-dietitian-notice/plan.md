# Meal Plan Dietitian Notice Implementation Plan

## Overview

Roadmap slice S-11 (M-3, PRD refs MS-02, MS-04, FR-006). Make the dashboard meal plan state plainly that it is informational only and does not replace a dietitian or doctor, and make sure that notice is visible in every state of the meal plan: with meals, with an empty meal list, and with the nausea toggle on.

## Current State Analysis

- The meal plan renders only inside the `showPlan` block of `src/pages/dashboard.astro:158-226` (`showPlan = dose !== null && weight !== null`, `src/pages/dashboard.astro:50`). It holds the protein goal, the nausea toggle, the meal-phase label and the meal list (or the empty-list message).
- A notice already exists at the bottom of that block, after the meal list (`src/pages/dashboard.astro:201-207`): "**Informational only — not medical advice.** Meal suggestions by cycle phase are general and have not been reviewed by a dietitian. Follow your prescriber's and dietitian's guidance." It renders in all three states already, but it never says the plan does not replace a dietitian or doctor (MS-04), and it sits below the meals, after the user has already read the protein goal and suggestions.
- A separate cycle-status notice (`src/pages/dashboard.astro:147-155`) is about dosing, not the meal plan — out of scope.
- `/taper` puts its notice at the top of the page (`src/pages/taper.astro:40-47`); that is the pattern MS-02 points at.
- PRD `## Non-Goals` (`context/foundation/prd.md:176-178`) states the MVP "nie zastępuje porady dietetyka ani lekarza" — the source for the new sentence, so no new medical wording is invented.
- No automated test renders Astro pages; `scripts/smoke.mjs` only checks the dashboard status code for a user with no dose, so the plan block is never rendered there.

## Desired End State

Whenever the meal plan is shown, one amber `role="note"` box sits at the top of the meal-plan block, above the protein goal, saying the plan is informational only, is not medical advice, and does not replace a dietitian or doctor. The old bottom notice is gone, so there is exactly one meal-plan notice. Verify by rendering `/dashboard` for a user with a dose and a weight in the three states and finding the notice text in each response.

### Key Discoveries:

- Single render site for the plan: `src/pages/dashboard.astro:158` (`{showPlan ? (...)`).
- Notice styling to reuse verbatim: `src/pages/dashboard.astro:201-204` / `src/pages/taper.astro:40-43` (`role="note"`, amber border/bg classes).
- The "not reviewed by a dietitian" claim is true per the placeholder comment at `src/lib/services/mealplan.ts:19-22`.

## What We're NOT Doing

- Not changing the cycle-status "not medical advice" notice (`src/pages/dashboard.astro:147-155`) or the `/taper` notice.
- Not touching the protein target, its rule, source or cap (S-10, S-12, S-13).
- Not adding any clinical claim beyond the PRD Non-Goal sentence.
- Not extracting a shared notice component — two other notices with different text exist and this slice does not need a refactor.
- Not adding a page-rendering test harness; no such harness exists in the repo.

## Implementation Approach

Move the existing meal-plan notice from the bottom of the plan block to its first child (above the protein-goal card) and extend its text with the PRD Non-Goal sentence. The notice stays outside the `filteredMeals.length === 0` branch and outside the nausea form, so it is unconditional within `showPlan`.

## Phase 1: Meal-plan notice wording and placement

### Overview

Rewrite and relocate the single meal-plan notice in the dashboard.

### Changes Required:

#### 1. Dashboard meal-plan notice

**File**: `src/pages/dashboard.astro`

**Intent**: Remove the notice paragraph after the meal list and add it as the first element of the `showPlan` block, with wording that says the plan does not replace a dietitian or doctor.

**Contract**: Exactly one `<p role="note">` inside the `showPlan` block, placed before the protein-goal card, same amber classes as today (spacing adjusted for its new position). Text:
"**Informational only — not medical advice.** This meal plan does not replace advice from a dietitian or doctor. Meal suggestions by cycle phase are general and have not been reviewed by a dietitian. Follow your prescriber's and dietitian's guidance."
It must not sit inside any branch on `filteredMeals.length`, `nausea` or `mealPhase`.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Unit tests pass: `npm test`
- Production build succeeds: `npm run build`
- `tr -s '[:space:]' ' ' < src/pages/dashboard.astro | grep -o "does not replace advice from a dietitian or doctor" | wc -l` returns 1 (whitespace-normalised, because prettier may wrap the sentence across lines)

#### Manual Verification:

- Signed-in user with a dose and weight sees the notice above the protein goal when meals are listed
- Same user sees the notice when the meal list is empty (exclusions leave no meal for the phase)
- Same user sees the notice with `?nausea=1`
- Notice reads clearly and does not visually crowd the protein goal (browser check)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- None added: the change is template markup only; `src/lib/` logic is untouched.

### Integration Tests:

- None in the repo for rendered pages.

### Manual Testing Steps:

1. Start local Supabase and `npm run dev`; sign in as a user with a weight and a logged dose; `curl` `/dashboard` with the session cookie and confirm the notice text appears before "Today's protein goal".
2. Set dietary exclusions so no meal matches the current phase; confirm "No meals match your exclusions" and the notice both appear.
3. Request `/dashboard?nausea=1`; confirm the notice appears.
4. Open the dashboard in a browser and check the notice is readable and not cluttered.

## Performance Considerations

None.

## Migration Notes

None — no data or schema change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-11)
- PRD Non-Goals: `context/foundation/prd.md:176-178`
- Notice pattern: `src/pages/taper.astro:40-47`
- Current notice: `src/pages/dashboard.astro:201-207`
- Auto-answered decisions: `context/changes/meal-plan-dietitian-notice/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Meal-plan notice wording and placement

#### Automated

- [x] 1.1 Lint passes: `npm run lint` — 87a8c3e
- [x] 1.2 Astro type check passes: `npx astro check` — 87a8c3e
- [x] 1.3 Unit tests pass: `npm test` — 87a8c3e
- [x] 1.4 Production build succeeds: `npm run build` — 87a8c3e
- [x] 1.5 `tr -s '[:space:]' ' ' < src/pages/dashboard.astro | grep -o "does not replace advice from a dietitian or doctor" | wc -l` returns 1 (whitespace-normalised, because prettier may wrap the sentence across lines) — 87a8c3e

#### Manual

- [x] 1.6 Signed-in user with a dose and weight sees the notice above the protein goal when meals are listed — verified by orchestrator via curl on local preview (see decisions.md)
- [ ] 1.7 Same user sees the notice when the meal list is empty (exclusions leave no meal for the phase)
- [x] 1.8 Same user sees the notice with `?nausea=1` — verified by orchestrator via curl on local preview (see decisions.md)
- [ ] 1.9 Notice reads clearly and does not visually crowd the protein goal (browser check)
