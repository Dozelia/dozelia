# Profile Dietary Exclusions Implementation Plan

## Overview

Let a signed-in user set basic dietary exclusions on their profile — lactose intolerance, vegetarian, vegan, and gluten-free — by extending the existing `/profile` page and its form/submit. This is the roadmap's S-02: it turns F-01's `profiles.dietary_exclusions` column into a real, user-facing input, which the north star's (S-03) meal-plan filtering needs (FR-006, FR-008) instead of an always-empty array.

## Current State Analysis

- F-01 (`profile-domain-foundation`) already landed and is archived: `public.profiles.dietary_exclusions text[] not null default '{}'` exists, constrained by a CHECK constraint named `dietary_exclusions_allowed_values` to exactly `{lactose_intolerance, vegetarian, vegan}` (`context/archive/2026-09-24-profile-domain-foundation/plan.md`). That plan explicitly deferred widening this value set to S-02.
- S-01 (`profile-weight-goal`) already landed and is archived: it built `/profile` (`src/pages/profile.astro`), `ProfileForm` (`src/components/profile/ProfileForm.tsx`), and `POST /api/profile` (`src/pages/api/profile.ts`) for `weight`/`goal_weight`, and explicitly noted dietary exclusions "may extend this same `/profile` page later."
- `src/types.ts:1` — `export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan";` — matches the current CHECK constraint exactly; needs a 4th member.
- `src/pages/api/profile.ts` — `ProfileUpdateSchema` currently validates only `weight`/`goal_weight` via a shared `decimalKg` schema, and the Supabase `.update()` call only writes those two columns.
- `src/components/profile/ProfileForm.tsx` — renders two `FormField` number inputs inside one `<form method="POST" action="/api/profile">`, submitted via native form POST (no `fetch`/JSON).
- No checkbox/multi-select UI component exists in the repo. `src/components/ui/` only has `button.tsx` (shadcn "new-york" style, uses `@radix-ui/react-slot`). `SubmitButton.tsx` shows the established pattern: wrap the shadcn primitive, override styling via `className` to match the app's dark glassmorphism theme — don't use shadcn's default look as-is.
- `src/pages/dashboard.astro` and `/profile` don't need middleware changes — `/profile` is already in `PROTECTED_ROUTES` (`src/middleware.ts:4`, added by S-01).

### Key Discoveries:

- `supabase/migrations/20260924225536_create_profiles_table.sql:61-63` — the exact CHECK constraint to widen: `constraint dietary_exclusions_allowed_values check (dietary_exclusions <@ array['lactose_intolerance', 'vegetarian', 'vegan']::text[])`. Postgres has no `ALTER CHECK`; widening requires `DROP CONSTRAINT` + `ADD CONSTRAINT` with the new array in a new migration.
- `src/pages/api/profile.ts:7-16` — the exact schema/route shape to extend, matching S-01's redirect-with-query-param convention.
- Radix's `Checkbox` primitive (which shadcn's `checkbox` component wraps) renders a hidden native `<input type="checkbox">` when given `name`/`value`/`checked`, so multiple checkboxes sharing `name="dietary_exclusions"` are correctly collected by `request.formData().getAll("dietary_exclusions")` on the server, exactly like plain HTML checkboxes — no client-side `fetch`/JSON needed to keep the existing native-form convention.

## Desired End State

A signed-in user visiting `/profile` sees four checkboxes (Lactose intolerance, Vegetarian, Vegan, Gluten-free) reflecting their currently stored exclusions (all unchecked on a fresh account), can check any independent combination (no mutual-exclusivity rule), submit alongside weight/goal weight in the same form, and see the selection persisted and reflected after a page refresh. Verified by direct database inspection and manual click-through, consistent with S-01's verification approach (no automated test runner beyond ESLint/`astro check` exists in this repo).

## What We're NOT Doing

- No mutual-exclusivity or auto-select logic between "vegetarian" and "vegan" — both are independent checkboxes; selecting both is allowed and harmless.
- No values beyond the agreed four (`lactose_intolerance`, `vegetarian`, `vegan`, `gluten_free`) — no `nut_allergy`, `diabetic_friendly`, or free-text "other" field. PRD's Non-Goals cap this at "basic exclusions," not full medical-diet personalization.
- No separate form/section/endpoint for exclusions — they're posted together with `weight`/`goal_weight` through the existing `POST /api/profile`.
- No meal-plan or business-logic code that reads `dietary_exclusions` — that's S-03.
- No DELETE RLS policy or unit changes to `profiles` — untouched by this slice.

## Implementation Approach

Two phases, mirroring `CLAUDE.md`'s `schema/migration → business logic → API → clients` pattern: first widen the schema/type/API contract, then build the UI on top of it. This isolates the CHECK-constraint migration (the one irreversible-in-place change) from the UI work, so Phase 1 can be verified against the database independently of any component code.

## Phase 1: Widen dietary exclusions schema, type, and API route

### Overview

Add a migration widening the `dietary_exclusions_allowed_values` CHECK constraint to include `gluten_free`, extend the shared `DietaryExclusion` type, and extend `POST /api/profile` to validate and persist `dietary_exclusions` alongside the existing weight fields.

### Changes Required:

#### 1. Widen CHECK constraint migration

**File**: `supabase/migrations/20260927071356_widen_dietary_exclusions.sql`

**Intent**: Allow `gluten_free` as a 4th selectable exclusion value, per the agreed value set. Existing rows are unaffected — they only ever contain values from the original 3, which remain valid.

**Contract**: Drop and recreate the `dietary_exclusions_allowed_values` CHECK constraint on `public.profiles` with the widened array:

```sql
alter table public.profiles
  drop constraint dietary_exclusions_allowed_values;

alter table public.profiles
  add constraint dietary_exclusions_allowed_values
  check (dietary_exclusions <@ array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[]);
```

#### 2. Shared type widening

**File**: `src/types.ts`

**Intent**: Match the widened CHECK constraint so the client and server share one source of truth for allowed values.

**Contract**: `export type DietaryExclusion = "lactose_intolerance" | "vegetarian" | "vegan" | "gluten_free";` — no other change to the `Profile` interface.

#### 3. Profile update API route

**File**: `src/pages/api/profile.ts`

**Intent**: Accept and persist `dietary_exclusions` alongside `weight`/`goal_weight` in the same validation pass and the same DB update, keeping one submit/one redirect for all three fields.

**Contract**: Extend `ProfileUpdateSchema` with `dietary_exclusions: z.array(z.enum(["lactose_intolerance", "vegetarian", "vegan", "gluten_free"]))` — no `.default(...)` needed, since `form.getAll("dietary_exclusions")` always returns an array (`[]` when nothing is checked), never `undefined`, and `z.array(...)` already accepts `[]` on its own. Read the field via `form.getAll("dietary_exclusions")` (not `form.get`, since multiple checkboxes share this name) before calling `.safeParse`. Add `dietary_exclusions: parsed.data.dietary_exclusions` to the existing `.from("profiles").update({...})` call.

### Success Criteria:

#### Automated Verification:

- `npx supabase db reset` applies the new migration with no errors
- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Sign in via `/auth/signin`, then from the browser devtools console run `fetch('/api/profile', {method:'POST', body:new URLSearchParams({weight:'72.5', goal_weight:'', dietary_exclusions:'vegan'})})` — confirm the response's final URL is `/profile?success=1` and, via Supabase Studio or `psql`, that `profiles.dietary_exclusions` is `{vegan}` for that user
- Repeat with two values appended via `URLSearchParams` (`dietary_exclusions=vegan&dietary_exclusions=gluten_free`) — confirm both are stored as `{vegan, gluten_free}`
- Repeat with an empty submission (no `dietary_exclusions` key at all) — confirm the stored value becomes `{}` (default applied), not left unchanged
- Attempt (via `psql`, as the service role) to insert a `dietary_exclusions` value of `nut_allergy` — confirm it is still rejected by the CHECK constraint

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Checkbox UI and profile page wiring

### Overview

Add the shadcn `checkbox` component, extend `ProfileForm` with a 4-item independent checkbox group for dietary exclusions, and have `profile.astro` fetch and pass the user's current exclusions.

### Changes Required:

#### 1. Add shadcn checkbox component

**File**: `src/components/ui/checkbox.tsx` (generated)

**Intent**: Provide the underlying accessible checkbox primitive, following the same install convention as `button.tsx`.

**Contract**: `npx shadcn@latest add checkbox` — adds `@radix-ui/react-checkbox` to `package.json` and generates `src/components/ui/checkbox.tsx` in the "new-york" style.

#### 2. Profile page data fetch

**File**: `src/pages/profile.astro`

**Intent**: Fetch the user's current `dietary_exclusions` alongside `weight`/`goal_weight` so the form loads pre-checked.

**Contract**: Extend the existing `.select("weight, goal_weight")` call to `.select("weight, goal_weight, dietary_exclusions")`, extend the local `ProfileRow` interface with `dietary_exclusions: string[]`, and pass `dietaryExclusions={row?.dietary_exclusions ?? []}` as a new `ProfileForm` prop.

#### 3. ProfileForm checkbox group

**File**: `src/components/profile/ProfileForm.tsx`

**Intent**: Render four independent checkboxes (Lactose intolerance, Vegetarian, Vegan, Gluten-free) styled to match the existing dark glassmorphism form, each wired to the shadcn `Checkbox` with `name="dietary_exclusions"` and its own `value`, seeded from the new prop. No cross-field logic — checking one never affects another.

**Contract**: `interface Props` gains `dietaryExclusions: string[]`. Local `useState<Set<string>>` (or equivalent) initialized from the prop, toggled per-checkbox via `onCheckedChange`. Each `Checkbox` renders with `name="dietary_exclusions"` and a fixed `value` (one of the four allowed strings) so `request.formData().getAll("dietary_exclusions")` on the server collects exactly the checked ones. Section placed between the goal-weight field and the success/error banners.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Visiting `/profile` while signed in shows all four checkboxes matching the values stored during Phase 1's verification (or all unchecked on a fresh account)
- Checking "Vegetarian" and "Vegan" simultaneously is allowed — no error, no auto-toggle of the other
- Submitting with two boxes checked shows the existing success message and both values persist after a page refresh
- Unchecking all boxes and submitting persists an empty `dietary_exclusions` array, confirmed after refresh

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None — this repo has no test runner beyond ESLint/`astro check`, matching S-01's precedent. Correctness is covered by the manual boundary checks above (multi-value collection, empty-submission default, CHECK-constraint rejection).

### Integration Tests:

- `npm run smoke` remains the existing black-box, auth-only script and is not extended here — unaffected by this change.

### Manual Testing Steps:

1. `npx supabase db reset` to apply the widened CHECK constraint.
2. Use the browser-console `fetch` calls in Phase 1's Manual Verification to exercise the API boundary directly (single value, multiple values, empty submission, and a `psql` attempt at a disallowed value).
3. Visit `/profile`, confirm the checkboxes are pre-checked to match whatever Phase 1's `fetch` calls last stored.
4. Check/uncheck combinations through the actual form (including both "Vegetarian" and "Vegan" together) and confirm persistence after refresh.
5. Uncheck all boxes, submit, and confirm the stored array becomes empty after refresh.

## Performance Considerations

None — a single-row update/select by primary key, same as S-01.

## Migration Notes

This widens (does not replace) F-01's existing CHECK constraint. Existing rows are unaffected since their values are a subset of the new allowed array. No backfill needed. If a future slice needs to widen the set again, follow the same drop/recreate pattern shown in Phase 1.

`POST /api/profile` replaces `dietary_exclusions` wholesale on every submit — omitting the key means "clear it," not "leave unchanged" (see Phase 1's manual test on empty submission). No data is at risk in this rollout since no account has non-empty `dietary_exclusions` yet, but land both phases together rather than leaving Phase 1 alone in production: any request that still only sends `weight`/`goal_weight` would silently wipe exclusions once real data exists. Any future field added to this same combined form inherits the same wholesale-replace semantics.

## References

- PRD: `context/foundation/prd.md` (FR-008)
- Roadmap: `context/foundation/roadmap.md` (S-02)
- Foundation this slice builds on: `context/archive/2026-09-24-profile-domain-foundation/plan.md` (`profiles.dietary_exclusions` column, CHECK constraint, `Profile`/`DietaryExclusion` types)
- Sibling slice this extends: `context/archive/2026-09-24-profile-weight-goal/plan.md` (`/profile` page, `ProfileForm`, `POST /api/profile` pattern)
- Existing API route to extend: `src/pages/api/profile.ts`
- Existing UI component convention: `src/components/ui/button.tsx`, `src/components/auth/SubmitButton.tsx` (shadcn primitive + custom className)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Widen dietary exclusions schema, type, and API route

#### Automated

- [x] 1.1 `npx supabase db reset` applies the new migration with no errors — ecb36a4
- [x] 1.2 `npx astro check` passes — ecb36a4
- [x] 1.3 `npm run lint` passes — ecb36a4

#### Manual

- [x] 1.4 Single-value submission (`vegan`) stores `{vegan}` correctly — ecb36a4
- [x] 1.5 Multi-value submission (`vegan` + `gluten_free`) stores both — ecb36a4
- [x] 1.6 Empty submission (no `dietary_exclusions` key) stores `{}` — ecb36a4
- [x] 1.7 CHECK constraint still rejects a disallowed value (`nut_allergy`) via `psql` — ecb36a4

### Phase 2: Checkbox UI and profile page wiring

#### Automated

- [x] 2.1 `npx astro check` passes — fd80e75
- [x] 2.2 `npm run lint` passes — fd80e75

#### Manual

- [x] 2.3 `/profile` shows checkboxes pre-checked matching stored values — fd80e75
- [x] 2.4 "Vegetarian" and "Vegan" can both be checked simultaneously with no error or auto-toggle — fd80e75
- [x] 2.5 Submitting two checked boxes persists both after refresh — fd80e75
- [x] 2.6 Unchecking all boxes and submitting persists an empty array after refresh — fd80e75
