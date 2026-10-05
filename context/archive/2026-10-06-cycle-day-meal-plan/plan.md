# Cycle-Day Meal Plan Implementation Plan

> ⚠️ **UNREVIEWED PLACEHOLDER RULE — NOT DIETITIAN-VERIFIED.**
> The per-phase meal rule in this plan was drafted by the agent at the user's request because no sourced rule was available. It uses only existing meal properties (`protein_g`, `nausea_friendly`) and has **no clinical or dietetic basis**. It must be approved by the user at the plan gate and should be reviewed by a dietitian before being presented as guidance. The UI ships with a "not medical advice" notice.

## Overview

Roadmap slice S-09 (FR-006, FR-004): make the daily meal plan on `/dashboard` vary with the user's cycle day, instead of filtering only by dietary exclusions and the nausea toggle. The cycle is split into three named phases. Each phase restricts the catalogue using existing meal properties only, with no new columns and no migration.

## Current State Analysis

- `filterMeals(meals, exclusions, nauseaToday)` (`src/lib/services/mealplan.ts:7`) ignores the cycle day. Its only caller is `src/pages/dashboard.astro:57`.
- `doseCycleStatus` (`src/lib/services/cycle.ts:14`) already returns `cycleDay` (1-based, keeps counting past the cycle length: day 8, 9 …, never wraps) and is computed on the dashboard at `dashboard.astro:60` — currently _after_ the meal filtering block.
- `DRUG_CYCLE_RULES` (`src/lib/drugs.ts:12`) gives all three drugs a 7-day cycle.
- `meals` table (`supabase/migrations/20260928202417_create_doses_and_meals.sql:24`) has `protein_g numeric(5,1)` and `nausea_friendly boolean`; 12 seeded meals. `Meal` type at `src/types.ts:42`.
- Vitest is set up (`vitest.config.ts`, `npm test`, CI step); `src/lib/services/cycle.test.ts` is the pattern for colocated pure-logic tests.
- `protein_g` comes back from Supabase `numeric` — compare as a number (the existing UI already renders it directly).

## Desired End State

On `/dashboard`, with a dose logged and a weight set, the user sees which meal phase applies today (e.g. "Post-injection phase · days 1–2"), and the "Meals for today" list is filtered by that phase in addition to exclusions and the nausea toggle. Overdue/missed users (cycle day 8+) stay in the pre-next-dose phase. A "not medical advice" notice is shown with the meal list. Verified by unit tests on the phase mapping and filtering, plus a manual walk through days 1, 3, 6 and 9.

### Key Discoveries:

- `src/lib/services/mealplan.ts:7` — the single filtering function to extend.
- `src/pages/dashboard.astro:55-61` — `cycle` must be computed before `filterMeals` is called; today the order is reversed.
- Lesson "Use todayInWarsaw for every calendar today" (`context/foundation/lessons.md`) — the dashboard already derives `todayIso` via `todayInWarsaw`; the phase must come from `cycle.cycleDay`, never from a fresh `new Date()`.
- Lesson "Change SQL check constraints and their TS source together" — not triggered: no allowed-value set changes in SQL (phases live in TS only).
- Seed catalogue: "Koktajl proteinowy bananowy" (30 g, `nausea_friendly`, all four dietary tags) passes every phase × exclusion × nausea combination, so the seeded catalogue never yields an empty list.

## Decisions

### Phase boundaries (decided by the user)

| Phase            | Cycle days                                    |
| ---------------- | --------------------------------------------- |
| `post_injection` | 1–2                                           |
| `mid_cycle`      | 3–5                                           |
| `pre_next_dose`  | 6–7 and 8+ (holds until a new dose is logged) |

Same rule for all drugs (user decision).

### Per-phase meal rule — ⚠️ UNREVIEWED PLACEHOLDER, NOT DIETITIAN-VERIFIED

Drafted by the agent on the user's request; only existing properties; to be approved at the plan gate.

| Phase            | Meal must satisfy                    | Seeded meals that qualify (before exclusions) |
| ---------------- | ------------------------------------ | --------------------------------------------- |
| `post_injection` | `protein_g ≥ 20`                     | 10 of 12                                      |
| `mid_cycle`      | `protein_g ≥ 20`                     | 10 of 12                                      |
| `pre_next_dose`  | no extra condition (whole catalogue) | 12 of 12                                      |

Rationale for the placeholder: it makes the roadmap's own example ("higher-protein choices on the days after the injection") concrete using the properties that exist. It relaxes to the whole catalogue before the next dose. The 20 g threshold is arbitrary and has no source. Review F4 (user decision, option b): `nausea_friendly` is deliberately **not** a phase requirement, because requiring it left some dietary profiles (e.g. vegan) with a single meal on days 1–2. The nausea toggle remains the user's own control. As a result `post_injection` and `mid_cycle` currently share the same rule; they stay separate table entries so a dietitian-reviewed rule can diverge them.

### Assumptions (simplest safe defaults, chosen without further interview at the user's request)

- **A1 — Phase vs nausea toggle:** the filters compose (logical AND). The nausea toggle still requires `nausea_friendly`, in every phase, and narrows the phase-filtered list as it does today (e.g. `post_injection` + nausea → nausea-friendly meals ≥ 20 g).
- **A2 — Protein goal by phase:** unchanged. `proteinGoalForWeight` (weight × 1.2) is the same on every cycle day.
- **A3 — Empty-result fallback:** no relaxation and no fallback list. If phase + exclusions + nausea leave nothing, show the existing empty-state message, reworded to mention the phase. With the current seed this cannot happen (see Key Discoveries), and a unit test locks that in.

## What We're NOT Doing

- No new meal columns, tags or migrations; no seed data changes.
- No per-drug meal rules (one rule for all drugs).
- No change to the daily protein goal formula.
- No fallback/relaxation logic when the filtered list is empty.
- No dietitian sourcing of the rule. That is a follow-up before the rule is presented as guidance.
- No changes to cycle-day computation (`cycle.ts`), dose logging, or the taper page.

## Implementation Approach

Keep the rule as data plus one pure function in `src/lib/services/mealplan.ts`, following the S-07 pattern of "clinical figures as data, logic as a pure function". Add a `MealPhase` union type, a `mealPhaseForCycleDay(cycleDay)` mapper, and a phase rule table. `filterMeals` gains a phase parameter. The dashboard computes `cycle` first, derives the phase from `cycle.cycleDay`, passes it to `filterMeals`, and renders the phase label and a not-medical-advice notice.

## Phase 1: Phase rule and filtering logic

### Overview

Pure, unit-tested logic: map cycle day → meal phase and filter meals by phase. No UI changes.

### Changes Required:

#### 1. Shared type

**File**: `src/types.ts`

**Intent**: Add the meal-phase union so the service and dashboard share one name.

**Contract**: `export type MealPhase = "post_injection" | "mid_cycle" | "pre_next_dose";`

#### 2. Phase mapping, rule table, filtering

**File**: `src/lib/services/mealplan.ts`

**Intent**: Encode the user-decided phase boundaries and the placeholder per-phase rule as data. Then extend `filterMeals` to apply the phase rule together with exclusions and nausea (A1). Put a comment directly above the rule table saying it is an UNREVIEWED PLACEHOLDER, not dietitian-verified, so the status stays visible in code.

**Contract**:

- `mealPhaseForCycleDay(cycleDay: number): MealPhase` — `1–2 → post_injection`, `3–5 → mid_cycle`, `≥ 6 → pre_next_dose` (covers overdue/missed day 8+). Values `< 1` are not produced by `doseCycleStatus`; treat them as `post_injection`.
- `MEAL_PHASE_LABELS: Record<MealPhase, { label: string; days: string }>` — exactly `post_injection → { label: "Post-injection", days: "days 1–2" }`, `mid_cycle → { label: "Mid-cycle", days: "days 3–5" }`, `pre_next_dose → { label: "Pre-next-dose", days: "days 6–7+" }`. The dashboard renders `{label} · {days}`; manual checks 2.5–2.7 match these strings.
- A rule table keyed by `MealPhase` with `{ nauseaFriendlyOnly: boolean; minProteinG: number | null }`: `post_injection {false, 20}`, `mid_cycle {false, 20}`, `pre_next_dose {false, null}`. `nauseaFriendlyOnly` is `false` in all three phases (kept as a field so a reviewed rule can use it).
- `filterMeals(meals, exclusions, nauseaToday, phase: MealPhase): Meal[]` — the phase parameter is required. `proteinGoalForWeight` is unchanged (A2).

#### 3. Unit tests

**File**: `src/lib/services/mealplan.test.ts` (new, colocated, same style as `cycle.test.ts`)

**Intent**: Lock in the boundaries and the composed filter.

**Contract**: covers

- `mealPhaseForCycleDay` at days 1, 2, 3, 5, 6, 7, 8, 15 → expected phase (boundary on both sides, and overdue/missed holding `pre_next_dose`).
- `filterMeals` with a small fixture: `post_injection` drops a 19.5 g meal and keeps both a 20 g nausea-friendly and a 20 g non-nausea-friendly meal (inclusive threshold, no nausea requirement); `mid_cycle` keeps a 20 g non-nausea meal and drops a 19 g one; `pre_next_dose` returns everything that passes exclusions.
- Composition (A1): `post_injection` and `mid_cycle` + `nauseaToday = true` keep only nausea-friendly meals ≥ 20 g; exclusions still apply in every phase.
- A fixture mirroring the "Koktajl" seed meal (30 g, nausea-friendly, all four tags) survives every phase × nausea × all-exclusions combination (A3 guard).
- A vegan-exclusion fixture set (shake-like meal plus non-nausea vegan meals ≥ 20 g) returns more than one meal in `post_injection` without the nausea toggle.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

#### Manual Verification:

- The placeholder comment above the rule table in `mealplan.ts` is present and says it is unreviewed and not dietitian-verified

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human before proceeding to the next phase.

---

## Phase 2: Dashboard wiring and copy

### Overview

Use the phase on `/dashboard`: compute it from the cycle status, filter by it, show which phase applies, and add the not-medical-advice notice to the meal plan.

### Changes Required:

#### 1. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Compute `cycle` (from `todayIso` via `todayInWarsaw`) before the meal filtering. Derive `mealPhase = mealPhaseForCycleDay(cycle.cycleDay)` and pass it to `filterMeals`. In the meal-plan block, show the phase label and days above "Meals for today". Below the list, show a notice in the same style as the existing amber `role="note"` block: "**Informational only — not medical advice.** Meal suggestions by cycle phase are general and have not been reviewed by a dietitian. Follow your prescriber's and dietitian's guidance." Reword the empty state to "No meals match your exclusions for this phase right now." (A3).

**Contract**: frontmatter order becomes `todayIso` → `cycle` → `mealPhase` → `filterMeals(meals, dietaryExclusions, nausea, mealPhase)`. `cycle` is `null` when no dose exists, so `mealPhase` is `null` in that case and `filterMeals` is called only inside the existing `showPlan && dose && weight !== null` guard, where `cycle` is non-null (narrow with `cycle ?` or compute `mealPhase` inside the guard; no non-null assertion). `showPlan` gating (dose + weight) is unchanged. The protein goal card is unchanged (A2). The notice is shown whenever the meal-plan block renders (`showPlan`), regardless of cycle state and including the empty-state case.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Production build succeeds: `npm run build`

#### Manual Verification:

- With a dose dated today (day 1), the dashboard shows "Post-injection · days 1–2", the low-protein meals (pumpkin soup, pierogi) are absent and non-nausea-friendly meals ≥ 20 g (e.g. chicken, lentils) are present
- With a dose 3 days ago (day 4), it shows "Mid-cycle · days 3–5" and the low-protein meals (pumpkin soup, pierogi) are absent
- With a dose 5 days ago (day 6) and a dose 8 days ago (day 9, overdue), it shows "Pre-next-dose · days 6–7+" and the full exclusion-filtered list
- Toggling "Nauseous today" in post-injection or mid-cycle narrows the list to nausea-friendly meals ≥ 20 g
- The not-medical-advice notice is visible under the meal list in every phase

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- Phase boundaries 1/2/3/5/6/7/8/15, inclusive 20 g threshold, nausea composition, exclusions in every phase, the never-empty guard for the all-tags nausea-friendly meal, and a vegan profile keeping more than one meal in post-injection.

### Integration Tests:

- None added. The dashboard is server-rendered glue over the tested pure functions. `npm run smoke` covers auth only and is unaffected.

### Manual Testing Steps:

1. Sign in with a weight set; log a dose dated today → post-injection list (≥ 20 g meals); toggle nausea.
2. Delete the dose and log one 3 days back → mid-cycle list; toggle nausea.
3. Repeat with 5 and 8 days back → pre-next-dose, full list; overdue banner still shows from S-07.
4. Set all four exclusions → at least the protein shake remains in every phase.

## Performance Considerations

None. Filtering runs in memory over a 12-row catalogue.

## Migration Notes

None. No schema or data changes.

## Open Risks & Assumptions

- ⚠️ **The per-phase meal rule is an UNREVIEWED PLACEHOLDER, not dietitian-verified.** The 20 g threshold has no clinical source, and the phase rule does not use `nausea_friendly` (user decision, review F4). The user must approve it at the plan gate. Before it is presented as guidance, a dietitian should review it, and it should be replaced if needed (the rule table is the single place to change).
- A1–A3 above are agent-chosen defaults, not user decisions.
- If the catalogue is ever reduced so that no meal satisfies a phase plus exclusions, users see the empty state (no fallback by design, A3).

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-09)
- PRD: `context/foundation/prd.md` (FR-004, FR-006, FR-007)
- Prior cycle-day work: `context/archive/2026-10-05-drug-aware-cycle-day/plan.md`
- Lessons: `context/foundation/lessons.md`
- Code: `src/lib/services/mealplan.ts:7`, `src/lib/services/cycle.ts:14`, `src/pages/dashboard.astro:55-61`, `src/types.ts:42`, `supabase/migrations/20260928202417_create_doses_and_meals.sql:24`
- Test pattern: `src/lib/services/cycle.test.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Phase rule and filtering logic

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — f25f932
- [x] 1.2 Lint passes: `npm run lint` — f25f932
- [x] 1.3 Type check passes: `npx astro check` — f25f932

#### Manual

- [ ] 1.4 The placeholder comment above the rule table in `mealplan.ts` is present and says it is unreviewed and not dietitian-verified

### Phase 2: Dashboard wiring and copy

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — f25f932
- [x] 2.2 Lint passes: `npm run lint` — f25f932
- [x] 2.3 Type check passes: `npx astro check` — f25f932
- [x] 2.4 Production build succeeds: `npm run build` — f25f932

#### Manual

- [ ] 2.5 With a dose dated today (day 1), the dashboard shows "Post-injection · days 1–2", the low-protein meals (pumpkin soup, pierogi) are absent and non-nausea-friendly meals ≥ 20 g (e.g. chicken, lentils) are present
- [ ] 2.6 With a dose 3 days ago (day 4), it shows "Mid-cycle · days 3–5" and the low-protein meals (pumpkin soup, pierogi) are absent
- [ ] 2.7 With a dose 5 days ago (day 6) and a dose 8 days ago (day 9, overdue), it shows "Pre-next-dose · days 6–7+" and the full exclusion-filtered list
- [ ] 2.8 Toggling "Nauseous today" in post-injection or mid-cycle narrows the list to nausea-friendly meals ≥ 20 g
- [ ] 2.9 The not-medical-advice notice is visible under the meal list in every phase
