# Taper Schedule for Each Drug Implementation Plan

## Overview

Roadmap slice S-08 (M-2, Stream B): the user can view the tapering schedule on the correct dose ladder for Ozempic, Mounjaro or Wegovy, and `/taper` no longer assumes Ozempic. PRD ref: FR-010. Prerequisite S-06 (multi-drug dose log) is done.

## Current State Analysis

- The ladder is Ozempic-only. `TAPER_DOSE_LADDER_MG = [0.25, 0.5, 1, 2]` and `TAPER_STEP_WEEKS = 4` are in `src/lib/services/taper.ts:4-5`. `parseTaperDose` (`:7-9`) and `taperScheduleFor` (`:11-20`) both read that single constant.
- The types are Ozempic-specific: `OzempicDoseMg = 0.25 | 0.5 | 1 | 2` and `TaperStep.doseMg: OzempicDoseMg | null` (`src/types.ts:27-33`).
- The page assumes Ozempic. Its label reads "Current Ozempic dose (weekly)" (`src/pages/taper.astro:30`), and the options come from the Ozempic ladder (`:6`). The page reads one query param, `dose`, and runs no database query.
- S-06 provides `Drug = "ozempic" | "mounjaro" | "wegovy"` (`src/types.ts:10`), plus `DRUGS` and `DRUG_LABELS` (`src/lib/drugs.ts`). `doses.drug` is stored, but dose strength is not.
- The dashboard already has a latest-dose query pattern (`src/pages/dashboard.astro:24-30`: order by `dose_date` desc, then `created_at` desc, `limit(1)`, `maybeSingle()`). RLS scopes it to the user.
- `/taper` is already in `PROTECTED_ROUTES` (`src/middleware.ts:4`) and linked from the dashboard (`src/pages/dashboard.astro:188`).
- There is no unit-test runner. `scripts/smoke.mjs` does not touch `/taper`.

## Desired End State

- A signed-in user whose latest dose is Mounjaro opens `/taper` and finds Mounjaro preselected. The dose select offers 15, 12.5, 10, 7.5, 5 and 2.5 mg. Choosing 15 mg shows Weeks 1–4: 15 mg, Weeks 5–8: 12.5 mg, …, Weeks 21–24: 2.5 mg, then "From week 25: Stop".
- The user can switch the drug select to Ozempic or Wegovy and get that drug's ladder.
- A user with no logged dose sees the drug select with nothing selected. Once they choose a drug, the dose select for that drug appears.
- Ozempic schedules are identical to today's: 2 mg gives 4 dose rows and stops at week 17.
- An invalid input shows no schedule and no error. That covers an unknown `drug`, or a `dose` that is not on the chosen drug's ladder (for example `drug=ozempic&dose=15`, or a stale dose after switching drugs). A missing or empty `drug` falls back to the logged drug, or to no selection. A non-empty `drug` that is not in `DRUGS` resolves to no drug, so it never silently shows the logged drug's schedule.
- The not-medical-advice notice stays visible and no longer mentions a specific drug.
- The Wegovy ladder has been checked against the Wegovy SmPC and carries a source comment.

### Key Discoveries:

- Prescribing-information figures and sources are in `context/foundation/roadmap.md:29`. Ozempic: 0.25 / 0.5 / 1 / 2 mg. Mounjaro: 2.5 mg up to 15 mg in 2.5 mg steps. Wegovy: 0.25 / 0.5 / 1 / 1.7 / 2.4 mg, still unverified.
- The rule is a placeholder that has not been clinically validated (`src/lib/services/taper.ts:3`). The 4-week step stays as it is for every drug.
- `parseTaperDose` matches on the string, `String(dose) === raw`. This works for `2.5`, `12.5` and `1.7` because `String(12.5) === "12.5"`.

## What We're NOT Doing

- No change to the 4-week step rule, and no per-drug step length. The rule stays an unconfirmed placeholder.
- No storing of dose strength and no schema or migration change. The dose is still picked on the page.
- No per-drug cycle day, next-dose-due or missed-dose window. Those belong to S-07, which runs in parallel.
- No moving of the ladders into `src/lib/drugs.ts`. They stay in `taper.ts` to avoid conflicts with S-07.
- No calendar dates, reminders or automatic dosing.
- No unit-test runner. Verification uses lint, `astro check`, build and manual checks.
- No client-side JavaScript. The form stays a server-rendered GET form.

## Implementation Approach

Keep the taper rule in one file. `TAPER_LADDERS_MG: Record<Drug, readonly number[]>` replaces the single Ozempic constant, so the compiler requires a ladder for every drug. The parsers take the drug into account. The page works out the drug in this order: a valid `drug` URL param, then the drug of the latest logged dose, then none. Logic comes first (Phase 1, with the page compiling against the new API); the drug-aware UI follows in Phase 2.

## Critical Implementation Details

- **Drug precedence**: a valid URL `drug` must win over the logged drug. Otherwise a user cannot switch away from their logged drug. Validate the dose only against the resolved drug's ladder, so that a stale dose after a drug switch produces no schedule instead of the wrong one.

## Phase 1: Per-drug ladders and service

### Overview

Verify the Wegovy figures, then make the taper service drug-aware.

### Changes Required:

#### 1. Re-verify the Wegovy ladder

**File**: none (research step). The result is recorded in the source comment in change 3.

**Intent**: Before coding the Wegovy ladder, confirm its maintenance and escalation dose levels against the Wegovy SmPC (medicines.org.uk/emc/product/102093/smpc). The roadmap flags the current figures as read from a search summary. If the label differs from 0.25 / 0.5 / 1 / 1.7 / 2.4 mg, use the label's levels and note the difference in the phase commit message.

**Contract**: The Wegovy ladder in code equals the SmPC dose levels, and the comment cites the SmPC URL.

#### 2. Generic dose types

**File**: `src/types.ts`

**Intent**: Remove the Ozempic-only dose type, since the ladders now hold arbitrary mg values.

**Contract**: Delete `OzempicDoseMg`. `TaperStep.doseMg` becomes `number | null`. No other file references `OzempicDoseMg` besides `taper.ts`; confirm this with grep.

#### 3. Per-drug ladders and parsers

**File**: `src/lib/services/taper.ts`

**Intent**: Replace the single ladder with one ladder per drug, each with a source comment. Keep the "placeholder, not clinically validated" note on the step rule. Make parsing and schedule-building drug-aware.

**Contract**:

- `TAPER_LADDERS_MG: Record<Drug, readonly number[]>`, ascending: Ozempic `[0.25, 0.5, 1, 2]`, Mounjaro `[2.5, 5, 7.5, 10, 12.5, 15]`, Wegovy as verified in change 1.
- `TAPER_STEP_WEEKS = 4` (unchanged).
- `parseTaperDrug(raw: string | null): Drug | null` returns the value only if it is in `DRUGS`.
- `parseTaperDose(drug: Drug, raw: string | null): number | null` matches against that drug's ladder.
- `taperScheduleFor(drug: Drug, startMg: number): TaperStep[]` uses the same week arithmetic as today, over that drug's ladder.
- `TAPER_DOSE_LADDER_MG` is removed.

#### 4. Keep the page compiling

**File**: `src/pages/taper.astro`

**Intent**: Minimal adaptation to the new API, so the phase passes `astro check` and build before the UI work in Phase 2.

**Contract**: Call the new functions with `"ozempic"` as a temporary fixed drug. The page's behaviour is unchanged in this phase.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npx astro check` passes
- `npm run build` passes
- `grep -rn "OzempicDoseMg\|TAPER_DOSE_LADDER_MG" src` returns nothing

#### Manual Verification:

- The Wegovy ladder in `taper.ts` matches the SmPC, and the source comment cites it
- `/taper?dose=2` still shows the Ozempic schedule 2 → 1 → 0.5 → 0.25 mg, stopping from week 17

**Implementation Note**: Once automated verification passes, pause for manual confirmation before Phase 2.

---

## Phase 2: Drug-aware /taper page

### Overview

Default to the drug of the latest logged dose, let the user change it, and show the dose options for the selected drug.

### Changes Required:

#### 1. Resolve the drug

**File**: `src/pages/taper.astro`

**Intent**: Work out which drug to show, in order of precedence: a valid `drug` query param, then the drug of the user's latest logged dose, then none. The logged-drug fallback applies only when the `drug` param is missing or empty; a non-empty invalid `drug` (e.g. `foo`) resolves to none, so `/taper?drug=foo&dose=2` shows no schedule for every user.

**Contract**: The latest-dose query mirrors the dashboard (`select("drug")`, order by `dose_date` desc then `created_at` desc, `limit(1)`, `maybeSingle()`). It runs only when `createClient()` returns a client and `Astro.locals.user` is set; otherwise the prefill is skipped. The dose is parsed with `parseTaperDose(resolvedDrug, …)`. The schedule renders only when both the drug and the dose resolve.

#### 2. Two-field GET form and copy

**File**: `src/pages/taper.astro`

**Intent**: Add a drug select (options from `DRUGS` / `DRUG_LABELS`, with a "Select your medication…" placeholder) in front of the dose select. Render the dose select only once a drug is resolved, with options from that drug's ladder in descending order. Make the copy drug-neutral.

**Contract**: The form submits `drug` and `dose` via GET to `/taper`. With no drug resolved, only the drug select and the submit button render. The dose label reads "Current {DRUG_LABELS[drug]} dose (weekly)". The notice text names no drug. The table markup and the row wording are unchanged.

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npx astro check` passes
- `npm run build` passes

#### Manual Verification:

- A user whose latest dose is Mounjaro opens `/taper`: Mounjaro is preselected, and the dose options are 15, 12.5, 10, 7.5, 5 and 2.5 mg
- `/taper?drug=mounjaro&dose=15` shows six 4-week rows (15 → 2.5 mg) and "From week 25: Stop"
- `/taper?drug=wegovy&dose=<top level>` shows the verified Wegovy ladder stepping down to its lowest level, then Stop
- `/taper?drug=ozempic&dose=2` matches the Phase 1 Ozempic schedule
- A user with no logged dose sees no preselected drug; choosing a drug and submitting shows that drug's dose options
- `/taper?drug=ozempic&dose=15` and `/taper?drug=foo&dose=2` show no schedule and no error
- The not-medical-advice notice is visible in every state and names no specific drug

**Implementation Note**: Once automated verification passes, pause for manual confirmation.

---

## Testing Strategy

### Unit Tests:

- None. The project has no test runner, and adding one is out of scope (see What We're NOT Doing).

### Integration Tests:

- None beyond the existing CI lint and build.

### Manual Testing Steps:

1. Log a Mounjaro dose on a fresh account, open `/taper`, and confirm Mounjaro is prefilled. Select 15 mg and check the 25-week schedule.
2. Switch the drug to Ozempic, keep the stale `dose=15`, and submit: no schedule shows, and the Ozempic dose options appear.
3. Run through each drug's top dose and the invalid-URL cases listed in the Phase 2 criteria.

## Performance Considerations

One extra single-row, indexed-by-RLS query per `/taper` render. This is negligible.

## Migration Notes

None. There is no schema or data change. Existing `/taper?dose=…` links without `drug` still work for users whose latest dose is Ozempic. For other users they show no schedule until a dose on their own ladder is chosen.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-08; prescribing-information note at line 29)
- Previous taper slice: `context/archive/2026-10-05-therapy-exit-tapering-plan/plan.md`
- Drug list from S-06: `src/lib/drugs.ts`, `context/archive/2026-10-05-multi-drug-dose-log/plan.md`
- Latest-dose query pattern: `src/pages/dashboard.astro:24-30`
- Lessons: `context/foundation/lessons.md` (the SQL/TS allowed-value lesson does not apply because nothing touches SQL)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Per-drug ladders and service

#### Automated

- [x] 1.1 `npm run lint` passes
- [x] 1.2 `npx astro check` passes
- [x] 1.3 `npm run build` passes
- [x] 1.4 `grep -rn "OzempicDoseMg\|TAPER_DOSE_LADDER_MG" src` returns nothing

#### Manual

- [ ] 1.5 The Wegovy ladder in `taper.ts` matches the SmPC, and the source comment cites it
- [ ] 1.6 `/taper?dose=2` still shows the Ozempic schedule 2 → 1 → 0.5 → 0.25 mg, stopping from week 17

### Phase 2: Drug-aware /taper page

#### Automated

- [x] 2.1 `npm run lint` passes
- [x] 2.2 `npx astro check` passes
- [x] 2.3 `npm run build` passes

#### Manual

- [ ] 2.4 A user whose latest dose is Mounjaro opens `/taper`: Mounjaro is preselected, and the dose options are 15, 12.5, 10, 7.5, 5 and 2.5 mg
- [ ] 2.5 `/taper?drug=mounjaro&dose=15` shows six 4-week rows (15 → 2.5 mg) and "From week 25: Stop"
- [ ] 2.6 `/taper?drug=wegovy&dose=<top level>` shows the verified Wegovy ladder stepping down to its lowest level, then Stop
- [ ] 2.7 `/taper?drug=ozempic&dose=2` matches the Phase 1 Ozempic schedule
- [ ] 2.8 A user with no logged dose sees no preselected drug; choosing a drug and submitting shows that drug's dose options
- [ ] 2.9 `/taper?drug=ozempic&dose=15` and `/taper?drug=foo&dose=2` show no schedule and no error
- [ ] 2.10 The not-medical-advice notice is visible in every state and names no specific drug
