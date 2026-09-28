# Profile Dietary Exclusions — Plan Brief

> Full plan: `context/changes/profile-dietary-exclusions/plan.md`

## What & Why

Let a signed-in user set basic dietary exclusions (lactose intolerance, vegetarian, vegan, gluten-free) on their profile. This turns F-01's `profiles.dietary_exclusions` column into a real input and satisfies FR-008, which S-03's meal-plan filter (FR-006) needs instead of an always-empty array.

## Starting Point

F-01 already created `profiles.dietary_exclusions text[]` with a CHECK constraint fixed to 3 values (`lactose_intolerance`, `vegetarian`, `vegan`). S-01 already built `/profile`, `ProfileForm`, and `POST /api/profile` for `weight`/`goal_weight`, explicitly noting exclusions "may extend this same page later." No checkbox UI component exists yet — only `button.tsx` from shadcn.

## Desired End State

A user visiting `/profile` sees four checkboxes reflecting their stored exclusions, can check any independent combination, submits them together with weight/goal weight in the same form, and sees the selection persist after a refresh.

## Key Decisions Made

| Decision                 | Choice                                                | Why (1 sentence)                                                                 | Source                |
| ------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------- |
| Value set                | Widen to 4: add `gluten_free` to the existing 3       | Covers a very common real-world restriction; requires one small migration        | Plan (user-confirmed) |
| Vegetarian/vegan overlap | Independent checkboxes, no mutual-exclusivity rule    | Matches the DB's unconstrained array design; simplest client code                | Plan (user-confirmed) |
| Form structure           | Extend the existing `ProfileForm`/`POST /api/profile` | Matches S-01's own forward-looking note; smallest diff, one success/error banner | Plan (user-confirmed) |

## Scope

**In scope:** CHECK constraint migration widening to 4 values, `DietaryExclusion` type update, `POST /api/profile` accepting `dietary_exclusions[]`, shadcn checkbox component, `ProfileForm` checkbox group, `profile.astro` data fetch.

**Out of scope:** mutual-exclusivity/auto-select logic, any value beyond the agreed 4 (no `nut_allergy`, `diabetic_friendly`, free-text), a separate form/endpoint for exclusions, any meal-plan logic that reads this column (S-03).

## Architecture / Approach

Two phases following `schema/migration → business logic → API → clients`: Phase 1 widens the DB constraint, type, and API contract; Phase 2 builds the checkbox UI on top of the now-widened contract. Multiple checkboxes share `name="dietary_exclusions"`; the server collects them via `formData().getAll(...)`, keeping the existing native-form-POST convention (no `fetch`/JSON).

## Phases at a Glance

| Phase                            | What it delivers                                                                                   | Key risk                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| 1. Widen schema, type, API route | New migration, widened `DietaryExclusion` type, `POST /api/profile` accepts `dietary_exclusions[]` | Postgres has no `ALTER CHECK` — must drop/recreate the constraint correctly                    |
| 2. Checkbox UI and page wiring   | shadcn `checkbox`, `ProfileForm` checkbox group, `profile.astro` fetch                             | Radix `Checkbox` must render its hidden native input correctly for `formData().getAll` to work |

**Prerequisites:** F-01 and S-01 (both done).
**Estimated effort:** ~1 session across 2 phases — small, isolated slice mirroring S-01's shape.

## Open Risks & Assumptions

- Assumes Radix's `Checkbox` primitive emits a form-compatible hidden `<input>` when given `name`+`value`+`checked` — standard behavior, not yet verified against this repo's exact Radix version.
- Assumes the 4-value set is sufficient for MVP; PRD's Non-Goals caps scope at "basic exclusions," so further expansion is deliberately deferred.

## Success Criteria (Summary)

- User can independently check/uncheck any of the 4 exclusion checkboxes on `/profile` and see the change persist after refresh.
- Checking both "Vegetarian" and "Vegan" is allowed with no error.
- A disallowed value (e.g. `nut_allergy`) is still rejected at the database layer.
