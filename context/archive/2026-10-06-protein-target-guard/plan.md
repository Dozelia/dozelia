# Protein Target Guard Implementation Plan

## Overview

Roadmap slice S-12 (MS-03, FR-009). Today the dashboard turns any stored weight into a protein goal (`weight × 1.2`, rounded) with no guard. This change adds a guard next to the sourced rule in `src/lib/services/protein.ts`: below 50 kg the app shows no protein goal and no protein-based meal list, and says plainly to talk to a doctor or dietitian; the shown goal is never above 2.0 g per kg of body weight. The guard returns a result type that the dashboard renders and that S-13 will extend with a second "withheld" reason.

Decisions are taken and recorded in `context/foundation/protein-rule-sources.md`, section "Decisions for S-12 and S-13" (items 1 and 2). They are not clinician-reviewed; this plan adds no figure or clinical claim beyond them.

## Current State Analysis

- `src/lib/services/protein.ts:5-22` — `PROTEIN_RULE` (1.2 g/kg + source, 0.83 g/kg RDA + source) and `proteinGoalForWeight(weightKg) = Math.round(weightKg * 1.2)`. No guard, no result type.
- `src/lib/services/protein.test.ts` — pins rule values, source URLs, and goals for 50/70/82.5/100/150 kg.
- `src/pages/dashboard.astro:57-63` — when a dose, weight and meal phase exist, computes `proteinGoal` and `filteredMeals` unconditionally.
- `src/pages/dashboard.astro:153-245` — the `showPlan` block renders, in order: the S-11 "Informational only … does not replace advice from a dietitian or doctor" notice, the S-10 protein card (goal, rule line, source link, RDA line, adjusted-weight limitation, "not reviewed by a dietitian"), the nausea toggle, the meal-phase label and meal list, and the "Remove this dose" form.
- `src/pages/api/profile.ts:7-11` — weight is validated to 30–300 kg with at most one decimal, so the guard's live range is 30.0–49.9 kg.
- With the current 1.2 g/kg rule the 2.0 g/kg bound never binds (decision 2); it only guards a future rule change, so it must be tested by passing a different rate to the pure function.

## Desired End State

- `protein.ts` exports a `PROTEIN_GUARD` constant (threshold 50 kg, upper bound 2.0 g/kg, the withheld message, the cap note) and a pure `proteinTargetForWeight` that returns a discriminated `ProteinTarget` result.
- For weight ≥ 50 kg the dashboard renders exactly what it renders today (same goal number, same card, same meal list, same nausea toggle).
- For weight < 50 kg the dashboard shows the S-11 notice and the withheld message in place of the protein card; there is no protein goal, no nausea toggle, no meal-phase label and no meal list. The cycle card, "Remove this dose" form and "Log next dose" form are unchanged.
- Thresholds, the cap behaviour and the message wording are pinned in `protein.test.ts`.

Verification: `npm test`, `npm run lint`, `npx astro check`, `npm run build`, plus curl against `npm run preview` with a local Supabase user at 45 kg and at 50 kg.

### Key Discoveries:

- Lesson "Pin required clinical disclaimer wording with an automated check" (`context/foundation/lessons.md`): the withheld message and cap note live as exported constants in `protein.ts`, are rendered from there, and are pinned in `protein.test.ts`.
- `PROTEIN_RULE` uses `Object.freeze` for nested constants (`protein.ts:5`); `PROTEIN_GUARD` follows the same pattern.
- The S-11 notice is required "in every state of the meal plan" (roadmap S-11 outcome), so it must stay visible when the target is withheld.
- Weight is stored as `numeric(5, 2)` and arrives as a JS number (`dashboard.astro:15`); a 49.9 kg value must be withheld and 50 kg must not.

## What We're NOT Doing

- No height field, no BMI, no migration, no new profile field (decision 1; lead constraint).
- No health-condition handling or opt-out flag — that is S-13. The result type only leaves room for a second reason; no second reason is added.
- No change to the 1.2 g/kg rule, its sources, the RDA line, or the adjusted-weight limitation text (S-10).
- No change to the S-11 notice wording or position.
- No change to the per-meal 20 g placeholder in `src/lib/services/mealplan.ts` (tracked separately as roadmap Open Question 4).
- No guard on `goal_weight` (the target is computed from current weight only).
- No change to `/profile` or the profile API (no warning on save).

## Implementation Approach

Two small phases. Phase 1 adds the guard and its tests as pure logic next to the rule, keeping `proteinGoalForWeight` unchanged so the existing tests keep passing. Phase 2 switches the dashboard to the result type and renders the withheld branch.

## Critical Implementation Details

- **Cap rounding.** The shown goal must never exceed 2.0 g/kg of the stored weight. `Math.round(weight × 2.0)` can round up past the bound for one-decimal weights (e.g. 50.3 kg → 100.6 → 101 g), so the bound is `Math.floor(weight × maxGramsPerKg)` and the goal is `min(Math.round(weight × gramsPerKg), that floor)`. `capped` is true only when the floor is strictly lower than the unguarded value.
- **Boundary.** Withhold when `weightKg < 50`; 50 kg exactly gets a goal (60 g, as today).

## Phase 1: Guard and result type in the protein module

### Overview

Add the guard constants, the `ProteinTarget` result type and `proteinTargetForWeight` to `protein.ts`, and pin them in `protein.test.ts`.

### Changes Required:

#### 1. Guard constants and function

**File**: `src/lib/services/protein.ts`

**Intent**: Put the S-12 thresholds and user-facing wording next to the rule they guard so they cannot drift apart, and expose one function the dashboard calls. Extend the header comment to point at the "Decisions for S-12 and S-13" section and to say the guard thresholds are decisions, not clinician-reviewed findings.

**Contract**:

- `PROTEIN_GUARD` (frozen): `minWeightKg: 50`, `maxGramsPerKg: 2.0`, `lowWeightMessage`, `capNote`.
  - `lowWeightMessage` = `"We do not show a protein goal or protein-based meal suggestions for a body weight below 50 kg. Please talk to your doctor or dietitian about how much protein is right for you."`
  - `capNote` = `"This goal is capped at 2.0 g of protein per kg of your body weight."`
  - The message avoids apostrophes so the HTML-escaped output equals the constant byte for byte (curl check). Both strings interpolate nothing; the numbers 50 and 2.0 in the text are pinned by the test alongside the numeric fields so a change to one without the other fails.
- `ProteinWithheldReason = "low_weight"` (S-13 widens this union).
- `ProteinTarget = { kind: "goal"; grams: number; capped: boolean } | { kind: "withheld"; reason: ProteinWithheldReason; message: string }`.
- `proteinTargetForWeight(weightKg: number, gramsPerKg: number = PROTEIN_RULE.gramsPerKg): ProteinTarget` — pure; `gramsPerKg` is a parameter only so the cap can be tested while the live rule never reaches it.
- `proteinGoalForWeight` stays as is and keeps its tests.

#### 2. Unit tests

**File**: `src/lib/services/protein.test.ts`

**Intent**: Pin thresholds, boundary behaviour, cap behaviour and wording, per the lessons rule.

**Contract**: new `describe` blocks covering:

- `PROTEIN_GUARD.minWeightKg === 50`, `PROTEIN_GUARD.maxGramsPerKg === 2.0`.
- `lowWeightMessage` and `capNote` equal the exact strings above.
- Withheld: 30, 45, 49.9 kg → `{ kind: "withheld", reason: "low_weight", message: PROTEIN_GUARD.lowWeightMessage }`.
- Goal unchanged at and above the threshold: 50, 70, 82.5, 100, 150 kg → `{ kind: "goal", grams: proteinGoalForWeight(w), capped: false }` (60, 84, 99, 120, 180).
- Cap with a hypothetical rate of 2.5 g/kg: 80 kg → `{ grams: 160, capped: true }`; 50.3 kg → `{ grams: 100, capped: true }` (floor, not 101).
- Rate exactly 2.0 g/kg at 80 kg → `{ grams: 160, capped: false }`.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- `protein.test.ts` pins `minWeightKg` 50, `maxGramsPerKg` 2.0 and the exact `lowWeightMessage` and `capNote` strings
- Existing `proteinGoalForWeight` tests pass unchanged

**Implementation Note**: Phase blocks use plain bullets — the checkboxes live in `## Progress`.

---

## Phase 2: Dashboard renders the guarded target

### Overview

Switch `dashboard.astro` from `proteinGoalForWeight` to `proteinTargetForWeight` and render the withheld branch.

### Changes Required:

#### 1. Dashboard frontmatter

**File**: `src/pages/dashboard.astro`

**Intent**: Compute a `ProteinTarget` instead of a bare number, and only filter meals when the target is a goal.

**Contract**: `proteinGoal: number | null` is replaced by `proteinTarget: ProteinTarget | null`, set whenever `showPlan && weight !== null` (not gated on `mealPhase`, so the template never sees a null target inside `showPlan`; narrow with `proteinTarget?.kind` or a non-null guard so `astro check` passes). `filteredMeals` is computed only when `proteinTarget.kind === "goal"` and `mealPhase` is set. Import `PROTEIN_GUARD` and the type from `@/lib/services/protein`.

#### 2. Dashboard template

**File**: `src/pages/dashboard.astro`

**Intent**: Keep today's output for a goal; for a withheld target show the message instead of the card and hide everything protein-based.

**Contract**, inside the `showPlan` block:

- S-11 notice: unchanged and always rendered first.
- `kind === "goal"`: the existing protein card renders unchanged with `{proteinTarget.grams}g`; when `capped`, one extra line renders `PROTEIN_GUARD.capNote` under the rule line. Nausea toggle, meal-phase label and meal list render as today.
- `kind === "withheld"`: a single `role="note"` box styled like the existing amber notice shows `proteinTarget.message`; no extra profile link is added (the page footer already links to `/profile`). No protein card, no nausea toggle, no meal-phase label, no meal list.
- "Remove this dose" form renders in both branches.

### Success Criteria:

#### Automated Verification:

- Type check passes: `npx astro check`
- Lint passes: `npm run lint`
- Build passes: `npm run build`
- Unit tests pass: `npm test`
- curl on `/dashboard` (local Supabase, `npm run preview`) for a user at 50 kg with a dose today: HTML contains `60g`, the 1.2 g/kg rule line, both source URLs and the S-11 notice, and does not contain the low-weight message
- curl on `/dashboard` for the same user at 45 kg: whitespace-collapsed HTML contains `PROTEIN_GUARD.lowWeightMessage` and the S-11 notice, and contains no "Today&apos;s protein goal" card heading (the message itself contains the words "protein goal", so do not grep for that phrase), no "Meals for today", no `name="nausea"` input, and still contains the "Remove this dose" button

#### Manual Verification:

- Browser visual check at phone width: the withheld message box reads cleanly and the page has no empty gap where the card and meal list were
- Browser check: a 50 kg user sees the same dashboard as before this change

---

## Testing Strategy

### Unit Tests:

- Threshold boundary (49.9 withheld, 50 goal), lower validation bound (30 kg withheld).
- Goals ≥ 50 kg identical to `proteinGoalForWeight`, `capped: false`.
- Cap via injected rate, including the floor-vs-round case (50.3 kg).
- Exact wording of `lowWeightMessage` and `capNote`.

### Integration Tests:

- None automated; curl checks against the preview server in Phase 2.

### Manual Testing Steps:

1. `npx supabase start`, `npm run build`, `npm run preview`.
2. Sign up a throwaway user, set weight 50, log a dose today; curl `/dashboard` with the session cookie and check the goal-state assertions.
3. Set weight 45 (via `/api/profile` POST or SQL); curl `/dashboard` and check the withheld-state assertions.
4. Browser: view both states at phone width.

## Performance Considerations

None; one extra comparison per dashboard render.

## Migration Notes

None. No schema or data change.

## References

- Roadmap: `context/foundation/roadmap.md` — S-12 (and S-13 for the extension point)
- Decisions: `context/foundation/protein-rule-sources.md` — "Decisions for S-12 and S-13", items 1 and 2
- Lessons: `context/foundation/lessons.md` — "Pin required clinical disclaimer wording with an automated check"
- Prior change: `context/archive/2026-10-06-protein-rule-sourced/plan.md`
- Rule module: `src/lib/services/protein.ts:5-22`
- Dashboard: `src/pages/dashboard.astro:57-63`, `src/pages/dashboard.astro:153-245`
- Weight validation: `src/pages/api/profile.ts:7-11`
- Auto-answered planning decisions: `context/changes/protein-target-guard/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Guard and result type in the protein module

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — 2eb72e1
- [x] 1.2 Lint passes: `npm run lint` — 2eb72e1
- [x] 1.3 `protein.test.ts` pins `minWeightKg` 50, `maxGramsPerKg` 2.0 and the exact `lowWeightMessage` and `capNote` strings — 2eb72e1
- [x] 1.4 Existing `proteinGoalForWeight` tests pass unchanged — 2eb72e1

### Phase 2: Dashboard renders the guarded target

#### Automated

- [x] 2.1 Type check passes: `npx astro check` — 7c14059
- [x] 2.2 Lint passes: `npm run lint` — 7c14059
- [x] 2.3 Build passes: `npm run build` — 7c14059
- [x] 2.4 Unit tests pass: `npm test` — 7c14059
- [x] 2.5 curl on `/dashboard` for a 50 kg user shows the unchanged goal state — 7c14059
- [x] 2.6 curl on `/dashboard` for a 45 kg user shows the withheld state — 7c14059

#### Manual

- [ ] 2.7 Browser visual check at phone width of the withheld message box
- [ ] 2.8 Browser check: a 50 kg user sees the same dashboard as before this change
