# Protein target follows the logged weight Implementation Plan

## Overview

The dashboard daily protein target (`proteinTargetForProfile`) currently reads `profiles.weight`. After this change it reads the user's latest weight log entry (S-36 `weight_entries`), falling back to the profile weight when the user has no entries. The clinical limits are not touched: no target below 50 kg, never above 2.0 g/kg, hidden when the user opted out.

## Current State Analysis

- `src/pages/dashboard.astro:50-64` loads `profiles.weight` and uses it for `showWeightPrompt`, `showPlan` (`:76-77`), `proteinTarget` (`:85-86`) and `proteinRuleText` (`:113-116`).
- `src/lib/services/protein.ts` holds the rule (1.2 g/kg), the guard (`PROTEIN_GUARD`: min 50 kg, max 2.0 g/kg) and `proteinTargetForProfile`; pinned by `protein.test.ts`. These are decisions, not clinician-reviewed findings.
- `src/lib/services/weights.ts` has `weightHistoryQuery` (newest first); `weight_entries` has a unique `(user_id, entry_date)`, `weight_kg numeric(4,1)` 30–300, owner-only RLS; future dates are refused on write.
- S-36 deliberately left both weights independent and deferred the source-of-truth decision to this slice.

## Desired End State

A user with log entries sees the target computed from the newest entry (by date), with the guard applied to that weight (e.g. latest entry 49.9 kg → withheld even if the profile says 80 kg). A user with no entries sees no change. Editing or deleting the latest entry is reflected on the next dashboard load.

### Key Discoveries:

- Single point of use: only `dashboard.astro` consumes the weight for the target; `proteinTargetForProfile` already takes `weightKg`, so no change to protein rules is needed.
- Entries are unique per date, so "latest by `entry_date`" has no tie; ordering by `created_at` would let a backfilled entry override a newer weight.
- Lessons applied: decimals via `toLocaleString("pl-PL")` (`formatPlDecimal`); calendar dates are never derived from `new Date()` for "today" (not needed here); required disclaimer constants stay in `protein.ts`.

## Source of truth (decision)

**The latest weight log entry (newest `entry_date`) is the single source of truth for the protein target. `profiles.weight` is used only when the user has no entries.** Neither value is ever copied into the other, and nothing is stored: the effective weight is derived on each dashboard load. If the two disagree, the log wins and the dashboard shows the entry date next to the weight so the user can see why.

## What We're NOT Doing

- No change to `PROTEIN_RULE`, `PROTEIN_GUARD`, `proteinTargetForWeight`, `proteinTargetForProfile`, their messages or tests (only new tests are added beside them).
- No migration, no new table, no write from the log to `profiles.weight` or the reverse.
- No change to the profile form, the `/weight` page or its routes.
- No change to meal-plan filtering, cycle day, dose history or the nausea toggle.
- No new clinical or medical wording.

## Implementation Approach

Add a pure `effectiveWeight` helper and a `latestWeightQuery` to `src/lib/services/weights.ts`, a pure `proteinBasisText` to `protein.ts`, and wire three narrow regions of `dashboard.astro`. Unit tests prove the source rule and re-prove the guard boundaries with a log-derived weight.

## Phase 1: Source-of-truth helpers and tests

### Overview

Pure, unit-tested logic with no page changes.

### Changes Required:

#### 1. Latest-weight query and resolver

**File**: `src/lib/services/weights.ts`

**Intent**: Provide the single place that decides which weight the protein target uses.

**Contract**: `latestWeightQuery(supabase)` selects `entry_date, weight_kg` from `weight_entries` ordered by `entry_date` descending, `limit(1).maybeSingle()` (same style as `latestDoseQuery` in `src/lib/services/doses.ts:20`). `effectiveWeight(profileWeight: number | null, latest: { entry_date: string; weight_kg: number } | null): { weightKg: number; source: "log" | "profile"; entryDate: string | null } | null` — latest entry wins; else the profile weight; else `null`. A failed or missing lookup is passed as `null` (falls back to the profile weight).

#### 2. Basis text

**File**: `src/lib/services/protein.ts`

**Intent**: Replace the inline `proteinRuleText` string with a tested function that adds the entry date when the weight comes from the log.

**Contract**: `proteinBasisText(weightKg: number, entryDate: string | null, todayIso: string): string` returns today's text `"1,2 g białka na kg Twojej masy ciała (82,5 kg)."` when `entryDate` is null (byte-identical to the current output), and `"… (82,5 kg, wpis z 12 października)."` otherwise (date formatted `pl-PL`, `day: numeric, month: long`, `timeZone: "UTC"`). When the entry's year differs from the year of `todayIso` the year is added (`"wpis z 12 października 2025"`), so an old weight is visibly old. No staleness cut-off is applied (the PRD defines none; the entry always wins). `todayIso` is the dashboard's existing `todayIso` (`todayInWarsaw`), never `new Date()`. No rule or guard value is edited.

#### 3. Unit tests

**Files**: `src/lib/services/weights.test.ts`, `src/lib/services/protein.test.ts`

**Intent**: Pin the source rule and re-prove the limits on log-derived weights.

**Contract**: `effectiveWeight`: log wins over a different profile weight; profile fallback with no entry; `null` with neither; log entry used when profile weight is `null`. Through `proteinTargetForProfile(effectiveWeight(...))`: latest 49.9 with profile 80 → withheld `low_weight`; latest 50 → goal 60 g; latest 120 with profile 70 → goal 144 g (1.2 g/kg, not capped); opt-out → withheld `doctor_advised` regardless of source. `proteinBasisText`: both variants, plus the year shown for an entry from a previous year and omitted for the current year. Existing guard and wording tests stay untouched and green.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Existing protein guard tests unchanged: `git diff --stat -- src/lib/services/protein.ts` shows only the added `proteinBasisText`, and `protein.test.ts` only added cases

#### Manual Verification:

- None for this phase.

---

## Phase 2: Dashboard wiring

### Overview

Use the resolver on the dashboard with minimal edits.

### Changes Required:

#### 1. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Read the latest weight entry and feed the effective weight to the existing protein code.

**Contract**: exactly three regions are touched, nothing else (S-39 is expected to edit the dose history list and its data query, which must stay untouched):

1. **Frontmatter data fetch (~lines 28-64)**: import `latestWeightQuery`, `effectiveWeight`; add `latestWeightQuery(supabase)` as one more entry of the existing `Promise.all` (appended after `nauseaTodayQuery`, so S-39's additions elsewhere do not collide) and store the effective weight after `profileRow` is read (`weight` keeps meaning "weight used"; add a `weightEntryDate: string | null`).
2. **Derivation (~lines 76-87)**: no logic change beyond the above, since `weight` now holds the effective value; `showWeightPrompt`, `showPlan` and `proteinTargetForProfile({ weightKg: weight, … })` stay as they are.
3. **`proteinRuleText` (~lines 113-116)**: replaced by `proteinBasisText(weight, weightEntryDate, todayIso)`; the template at `~:281` is unchanged.

The template markup, imports of other helpers, dose history, nausea, navigation and styles are not touched. No new colour or copy outside `proteinBasisText`.

### Success Criteria:

#### Automated Verification:

- Type check passes: `npx astro check`
- Lint and unit tests pass: `npm run lint && npm test`
- Build passes: `npm run build`
- Colour and copy scans stay green (part of `npm test`)
- `git diff -U0 src/pages/dashboard.astro` hunks fall only in the three listed regions

#### Manual Verification:

- With a local Supabase: user with profile weight 80 and a log entry 70 kg shows 84 g and "(70 kg, wpis z …)"; deleting that entry returns 96 g with "(80 kg)" (curl the dashboard with a signed-in session)
- Log entry 49.9 kg hides the target with the low-weight message; opt-out still hides it
- Visual check of the protein card line wrapping in a browser

**Implementation Note**: Phase 2 verification curls need a signed-in session against local Supabase; the visual row is browser-only and goes under NEEDS HUMAN CHECK.

---

## Testing Strategy

### Unit Tests:

- `effectiveWeight` source rule and `proteinTargetForProfile` guard boundaries (49.9 / 50 / above-cap behaviour unchanged) with a log weight.
- `proteinBasisText` both variants and the previous-year case; existing wording pins unchanged.

### Integration Tests:

- `npm run smoke` stays green (no route changes).

### Manual Testing Steps:

1. Sign in, set profile weight 80, add log entry 70 kg → card shows 84 g.
2. Add an older-dated entry 90 kg → card unchanged (newest date wins).
3. Delete the 70 kg entry → card falls back to the 90 kg entry, then to the profile weight.

## Performance Considerations

One extra indexed `limit 1` query in the existing `Promise.all`; the `(user_id, entry_date)` unique index serves it.

## Migration Notes

None. Where the `weight_entries` migration is not yet applied in production the query returns an error and the dashboard falls back to the profile weight.

## References

- Roadmap: `context/foundation/roadmap.md` S-37
- Protein limits and decisions: `context/foundation/protein-rule-sources.md`, `src/lib/services/protein.ts:30-37`
- Latest-row query pattern: `src/lib/services/doses.ts:20`
- S-36 decisions: `context/archive/2026-10-12-weight-log/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Source-of-truth helpers and tests

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — c5b2e2d
- [x] 1.2 Lint passes: `npm run lint` — c5b2e2d
- [x] 1.3 Existing protein guard tests unchanged: protein.ts diff only adds `proteinBasisText`, protein.test.ts only adds cases — c5b2e2d

### Phase 2: Dashboard wiring

#### Automated

- [x] 2.1 Type check passes: `npx astro check` — c5b2e2d
- [x] 2.2 Lint and unit tests pass: `npm run lint && npm test` — c5b2e2d
- [x] 2.3 Build passes: `npm run build` — c5b2e2d
- [x] 2.4 Colour and copy scans stay green (part of `npm test`) — c5b2e2d
- [x] 2.5 `git diff -U0 src/pages/dashboard.astro` hunks fall only in the three listed regions — c5b2e2d

#### Manual

- [x] 2.6 Profile 80 kg + log 70 kg shows 84 g with "(70 kg, wpis z …)"; deleting the entry returns 96 g with "(80 kg)" — c5b2e2d
- [x] 2.7 Log entry 49.9 kg hides the target with the low-weight message; opt-out still hides it — c5b2e2d
- [ ] 2.8 Visual check of the protein card line wrapping in a browser
