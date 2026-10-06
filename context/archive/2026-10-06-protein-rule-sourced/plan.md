# Protein rule with its source — Implementation Plan

## Overview

Roadmap slice S-10 (MS-01, FR-009). The dashboard shows "Today's protein goal: Ng" with no explanation. This change moves the 1.2 g/kg rule and its published source into one module and shows the user the rule, a link to its source, the Polish RDA as context, and a plain statement that this is general guidance from published sources that has not been reviewed by a dietitian. The computed goal value does not change.

## Current State Analysis

- The rule is a bare literal: `proteinGoalForWeight(weightKg) = Math.round(weightKg * 1.2)` in `src/lib/services/mealplan.ts:3-5`, with no comment or source.
- Its only consumer is `src/pages/dashboard.astro:4,61`, which renders `{proteinGoal}g` under "Today's protein goal" (`src/pages/dashboard.astro:166-169`) inside the `showPlan` block, below the S-11 meal-plan notice (`:161-165`).
- No unit test covers `proteinGoalForWeight` (`src/lib/services/mealplan.test.ts` tests only `mealPhaseForCycleDay` and `filterMeals`).
- The sourced rule is documented in `context/foundation/protein-rule-sources.md`: 1.2 g/kg = lower bound of the range proposed during active weight reduction in the 2025 joint advisory (ACLM, ASN, OMA, TOS; Am J Clin Nutr, 30 May 2025, https://pmc.ncbi.nlm.nih.gov/articles/PMC12264624/). Polish adult RDA 0.83 g/kg/day (NIZP PZH-PIB, https://www.pzh.gov.pl/bialko/). Not dietitian-reviewed. Known limitation: sources use adjusted body weight; the app uses actual weight because the profile has no height.

## Desired End State

- `src/lib/services/protein.ts` is the single place holding the rule (grams per kg), its source (label + URL), the RDA context (value + label + URL), and `proteinGoalForWeight`. No other file contains the literal `1.2` for protein or the source URLs.
- The dashboard, wherever the protein goal appears, also shows: the rule ("1.2 g of protein per kg of body weight"), a link to the joint advisory, "For comparison, the Polish adult RDA is 0.83 g/kg" with a link, a statement that this is general guidance from published sources and has not been reviewed by a dietitian, and a one-sentence note that the sources base the target on adjusted body weight for people with obesity while the app uses actual weight.
- For any weight, the displayed goal equals the value the app showed before this change.

Verify: `npm test` (new protein tests), `npm run lint`, `npx astro check`, `npm run build`; curl the dashboard as a signed-in user with a weight and a dose and find the rule text, both source URLs and the "not been reviewed by a dietitian" sentence next to the unchanged goal.

### Key Discoveries:

- Source-object precedent: `DrugCycleRule.source: { label: string; url: string }` (`src/types.ts:21`, values in `src/lib/drugs.ts:12-31`). Reuse the same `{ label, url }` shape.
- Placeholder-comment precedent: `MEAL_PHASE_RULES` in `src/lib/services/mealplan.ts:19-27` carries an "UNREVIEWED PLACEHOLDER" comment naming it the only place to change. The protein rule gets an equivalent comment: sourced, not dietitian-reviewed, single place, pointer to `context/foundation/protein-rule-sources.md`.
- Notice styling precedent: `role="note"` amber box at `src/pages/dashboard.astro:161`; links use `text-purple-300 hover:underline`.
- No lessons in `context/foundation/lessons.md` apply directly (no allowed-value set, no "today" logic).

## What We're NOT Doing

- No change to the goal value or rounding (`Math.round(weight * 1.2)`).
- No height, adjusted body weight, or any new profile field (S-12 question).
- No cap, upper bound, low-weight threshold or condition-based withholding (S-12, S-13). The 2.0 g/kg bound and the 1.2–1.6 / 1.2–2.0 ranges are not shown or encoded here.
- No change to the meal-phase placeholder rule (`MEAL_PHASE_RULES`) or the S-11 notice wording.
- No database migration, no API change.
- No new clinical wording beyond what `protein-rule-sources.md` states.

## Implementation Approach

Extract first, then display. Phase 1 creates the rule module with tests that pin the value and the source, and switches the dashboard import (behaviour-neutral). Phase 2 renders the rule, sources and disclaimer from the module's exported data, so the UI never hard-codes the number or URL.

## Phase 1: Protein rule module

### Overview

Single source of truth for the rule and its source, with unit tests; no user-visible change.

### Changes Required:

#### 1. Rule module

**File**: `src/lib/services/protein.ts` (new)

**Intent**: Hold the protein rule, its published source, the RDA context and the goal function in one reviewed place that S-12 can import and extend.

**Contract**: Exports a frozen `PROTEIN_RULE` constant with `gramsPerKg: 1.2`, `source: { label, url }` (joint advisory of ACLM, ASN, OMA and TOS, Am J Clin Nutr 2025, PMC12264624 URL) and `referenceIntake: { gramsPerKg: 0.83, source: { label, url } }` (Polish adult RDA, NIZP PZH-PIB, `https://www.pzh.gov.pl/bialko/`); and `proteinGoalForWeight(weightKg: number): number` returning `Math.round(weightKg * PROTEIN_RULE.gramsPerKg)`. A header comment states: sourced from published guidance, not reviewed by a dietitian, this is the only place to change the rule, details in `context/foundation/protein-rule-sources.md`. Source shape is `{ label: string; url: string }`, same as `DrugCycleRule.source`; if a named type is wanted, add it to `src/types.ts`.

#### 2. Remove the old definition

**File**: `src/lib/services/mealplan.ts`

**Intent**: Delete `proteinGoalForWeight` here so the rule exists only once.

**Contract**: `mealplan.ts` no longer exports `proteinGoalForWeight`.

#### 3. Switch the consumer

**File**: `src/pages/dashboard.astro`

**Intent**: Import `proteinGoalForWeight` from `@/lib/services/protein` instead of `mealplan`.

**Contract**: Import line only; rendering unchanged in this phase.

#### 4. Unit tests

**File**: `src/lib/services/protein.test.ts` (new)

**Intent**: Pin the rule so an accidental change to the value or source fails CI.

**Contract**: Tests that `PROTEIN_RULE.gramsPerKg === 1.2`, `referenceIntake.gramsPerKg === 0.83`, both source URLs equal the ones in `protein-rule-sources.md`, and `proteinGoalForWeight` returns the same values as the old formula for a table of weights (e.g. 50 → 60, 70 → 84, 82.5 → 99, 100 → 120, 150 → 180).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- The rule literal exists only in the new module: `grep -rn "\* 1\.2\|gramsPerKg: 1\.2" src` matches only `src/lib/services/protein.ts` (and its test)

#### Manual Verification:

- Dashboard (curl as a signed-in user with weight and a dose) shows the same goal number as before the change for the same weight

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Show the rule, its source and the disclaimer on the dashboard

### Overview

The protein goal card explains where the number comes from and how far it can be trusted.

### Changes Required:

#### 1. Protein goal card

**File**: `src/pages/dashboard.astro` (card at `:166-169`)

**Intent**: Under the goal number, render the rule and its provenance using values read from `PROTEIN_RULE`, never hard-coded in the template.

**Contract**: The card contains, in this order:

- the goal (`{proteinGoal}g`, unchanged);
- the rule: "{gramsPerKg} g of protein per kg of your body weight ({weight} kg)";
- "Source:" + external link (`target="_blank" rel="noopener noreferrer"`) with `PROTEIN_RULE.source.label` to `PROTEIN_RULE.source.url`;
- "For comparison, the Polish adult RDA is {referenceIntake.gramsPerKg} g/kg" + link to its source;
- "The sources base this target on adjusted body weight for people with obesity; this app uses your actual weight." (from the Known limitation in `protein-rule-sources.md`; no figure);
- "This is general guidance from published sources. It has not been reviewed by a dietitian."

Use existing classes (`text-sm text-blue-100/70`, links `text-purple-300 hover:underline`). Wording may be tightened by the implementer but must keep: the rule value, a source link, the RDA context, "general guidance from published sources", and "not been reviewed by a dietitian". No other text claiming clinical backing.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- The template does not hard-code the rule or the source URLs: `grep -n "1\.2\|0\.83\|PMC12264624\|pzh.gov.pl" src/pages/dashboard.astro` returns nothing

#### Manual Verification:

- Curl of `/dashboard` (signed-in user with weight and a dose, dev or preview server; collapse whitespace first, e.g. `| tr -s '[:space:]' ' '`, because Prettier may wrap the sentences across lines) contains the goal, "per kg", the PMC12264624 URL, the pzh.gov.pl URL, "general guidance from published sources" and "not been reviewed by a dietitian"
- Curl of `/dashboard` for a user without a weight shows no protein card and no rule text (unchanged prompt)
- Visual check in a browser: the card reads cleanly on a phone-width viewport and the source links open in a new tab

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `protein.test.ts`: rule value, RDA value, source URLs, goal table matching the old formula (including a non-integer weight to cover rounding).

### Integration Tests:

- None automated; dashboard rendering verified by curl against a running server with local Supabase.

### Manual Testing Steps:

1. `npx supabase start`, `npm run dev`; sign up/in a test user, set weight 82.5 kg in `/profile`, log a dose.
2. Curl `/dashboard` with the session cookie; confirm goal 99g and the rule, source, RDA and disclaimer text.
3. Clear the weight (or use a fresh user); confirm no protein card or rule text.
4. Browser: check phone-width layout and that links open in a new tab.

## Performance Considerations

None; static data and one multiplication.

## Migration Notes

None; no schema or data change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-10)
- Sources and limits: `context/foundation/protein-rule-sources.md`
- Source-object pattern: `src/lib/drugs.ts:12-31`, `src/types.ts:21`
- Current rule: `src/lib/services/mealplan.ts:3-5`; consumer `src/pages/dashboard.astro:61,166-169`
- Prior slice notice: `context/archive/2026-10-06-meal-plan-dietitian-notice/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Protein rule module

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 3d0cd0a
- [x] 1.2 Lint passes: `npm run lint` — 3d0cd0a
- [x] 1.3 Type check passes: `npx astro check` — 3d0cd0a
- [x] 1.4 Build passes: `npm run build` — 3d0cd0a
- [x] 1.5 The rule literal exists only in the new module — 3d0cd0a

#### Manual

- [x] 1.6 Dashboard shows the same goal number as before the change for the same weight — 3d0cd0a

### Phase 2: Show the rule, its source and the disclaimer on the dashboard

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 1054185
- [x] 2.2 Lint passes: `npm run lint` — 1054185
- [x] 2.3 Type check passes: `npx astro check` — 1054185
- [x] 2.4 Build passes: `npm run build` — 1054185
- [x] 2.5 The template does not hard-code the rule or the source URLs — 1054185

#### Manual

- [x] 2.6 Curl of `/dashboard` shows goal, rule, both source URLs and the disclaimer text — 1054185
- [x] 2.7 Curl of `/dashboard` for a user without a weight shows no protein card or rule text — 1054185
- [ ] 2.8 Visual check: phone-width layout and links open in a new tab
