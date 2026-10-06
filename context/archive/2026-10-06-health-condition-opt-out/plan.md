# Health-Condition Opt-Out Implementation Plan

## Overview

Roadmap slice S-13 (MS-03). A user can tell the app, with one yes/no setting on the profile, that their doctor has advised a different protein intake (for example because of kidney disease). When the setting is on, the dashboard shows no protein goal and no protein-based meal list, and shows a plain message to follow their doctor's or dietitian's advice. The setting stores no diagnosis and is off by default.

Decisions are taken and recorded in `context/foundation/protein-rule-sources.md`, section "Decisions for S-12 and S-13", item 3 (reason: KDIGO 2024, source 3 — kidney disease needs a different target, so the general rule must not be applied and the app must not prescribe one). They are not reviewed by a clinician or lawyer; this plan adds no clinical figure and no privacy-policy text.

## Current State Analysis

- `supabase/migrations/20260924225536_create_profiles_table.sql` — `profiles` (`id` FK to `auth.users` with `on delete cascade`, `weight`, `goal_weight`, `dietary_exclusions`). RLS enabled with three row-level policies for `authenticated`: `profiles_select_own`, `profiles_insert_own`, `profiles_update_own` (all `auth.uid() = id`). No column-level grants. `handle_new_user` inserts `(id)` only, so any new column needs a default.
- `src/lib/services/protein.ts:36-50` — S-12 result type: `ProteinWithheldReason = "low_weight"`, `ProteinTarget = goal | withheld { reason, message }`, and `proteinTargetForWeight(weightKg, gramsPerKg = 1.2)`. `PROTEIN_GUARD` holds the 50 kg / 2.0 g/kg thresholds and pinned wording.
- `src/lib/services/protein.test.ts` — pins `PROTEIN_RULE`, `PROTEIN_GUARD` wording and `proteinTargetForWeight` behaviour.
- `src/pages/dashboard.astro:26-63` — selects `weight, goal_weight, dietary_exclusions`; computes `proteinTarget = proteinTargetForWeight(weight)` when `showPlan` and filters meals only for `kind === "goal"`.
- `src/pages/dashboard.astro:153-245` — the `showPlan` block already renders: S-11 notice always; the protein card, nausea toggle and meal list for `kind === "goal"`; one amber `role="note"` box with `proteinTarget.message` for `kind === "withheld"`; "Remove this dose" in both branches. A second withheld reason needs no template branch.
- `src/pages/api/profile.ts` — zod `ProfileUpdateSchema` over form fields `weight`, `goal_weight`, `dietary_exclusions[]`; one `update` on `profiles` with `.eq("id", user.id)`.
- `src/components/profile/ProfileForm.tsx` — React island; shadcn `Checkbox` with `name`/`value` already submits with the native form (dietary exclusions).
- `src/pages/profile.astro:13-30` — selects the same three columns and passes them as props.
- `src/types.ts:3-8` — `Profile` interface.
- `src/pages/api/account/delete.ts` — deletes the `auth.users` row via the admin client; the profile row goes by the FK cascade.

## Desired End State

- `profiles.doctor_advised_different_protein boolean not null default false` exists; existing rows read `false`; RLS policies are unchanged and cover the column; deleting the account deletes the row (and the flag).
- `/profile` shows a checkbox labelled exactly "My doctor has advised a different protein intake (for example because of kidney disease)", off by default, with the consent statement directly next to it. Saving persists the value; unticking and saving turns it off.
- With the setting on, `/dashboard` shows the S-11 notice and the doctor-advised message in place of the protein card; no protein goal, no nausea toggle, no meal-phase label, no meal list. Cycle card and dose forms unchanged. With the setting off, the dashboard is exactly as after S-12 (including the low-weight guard).
- Label, consent statement and message are exported constants in `protein.ts`, rendered from there and pinned in `protein.test.ts`.

Verification: `npm test`, `npm run lint`, `npx astro check`, `npm run build`, SQL queries against local Supabase, and curl against `npm run preview`.

### Key Discoveries:

- S-12 left the extension point: `ProteinWithheldReason` is a union and the dashboard's withheld branch renders `proteinTarget.message` generically (`dashboard.astro`, withheld `role="note"` box).
- Lesson "Pin required clinical disclaimer wording with an automated check" → all three strings live in `protein.ts` and are pinned in tests.
- Lesson "Change SQL check constraints and their TS source together" does not apply: decision 3 replaced a condition list with one boolean, so there is no allowed-value set or CHECK constraint (the roadmap Risk line predates that decision). Column and TS type still land in the same phase.
- S-12 plan-review F1: an apostrophe in a message is HTML-escaped (`&apos;`/`&#39;`), breaking byte-exact curl checks; all new strings avoid apostrophes.
- Astro CSRF check: form POSTs via curl need an `Origin` header (S-12 decisions.md).

## What We're NOT Doing

- No diagnosis, no list of conditions, no free-text field, no new table (decision 3; lead).
- No change to the S-12 low-weight guard, its thresholds, wording, `proteinTargetForWeight` signature or its tests — only composition.
- No CKD or other alternative protein target; the app withholds and refers.
- No privacy-policy or data-protection text (human/legal follow-up, decision 4).
- No PRD change.
- No change to RLS policies or the account-deletion endpoint (verified, not modified).
- No change to the `showWeightPrompt` text when weight is unset (recorded as FOLLOW-UP in decisions.md).
- No change to the S-11 notice or the S-10 protein card content.

## Implementation Approach

Three small phases in the repo's usual order: additive migration + type, pure logic + tests next to the S-12 guard, then profile form/API and dashboard wiring. `proteinTargetForProfile` checks the opt-out first and otherwise delegates to the unchanged `proteinTargetForWeight`, so there is one result type, one dashboard branch, and the S-12 guard composes underneath.

## Critical Implementation Details

- **Precedence.** When the opt-out is on, return the `doctor_advised` result regardless of weight (including below 50 kg); only when it is off does the S-12 low-weight guard and cap apply.
- **Unchecked checkbox.** An unticked checkbox sends no form field. The API must treat a missing field as `false` and write it explicitly, otherwise a user can never turn the setting off.

## Phase 1: Additive migration and profile type

### Overview

Add the boolean column with a default, and the matching TS field.

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261006120000_add_doctor_advised_different_protein.sql` (naming format `YYYYMMDDHHmmss_short_description.sql`; timestamp must sort after `20261005120000_widen_doses_drug.sql`)

**Intent**: Store only the user's yes/no answer on their own profile row; additive so existing rows and the signup trigger stay valid.

**Contract**: `alter table public.profiles add column doctor_advised_different_protein boolean not null default false;` plus a `comment on column` stating it is a consent-based flag used only to hide the protein goal and holds no diagnosis. No policy, grant, trigger or constraint changes.

#### 2. Profile type

**File**: `src/types.ts`

**Intent**: Keep the shared entity in step with the column.

**Contract**: `Profile` gains `doctor_advised_different_protein: boolean`.

### Success Criteria:

#### Automated Verification:

- Migration applies cleanly on local Supabase: `npx supabase db reset` (or `npx supabase migration up`) exits 0
- SQL: `information_schema.columns` shows `doctor_advised_different_protein` as `boolean`, `is_nullable = NO`, default `false`, and every pre-existing `profiles` row reads `false`
- SQL: `pg_policies` for `public.profiles` lists exactly `profiles_select_own`, `profiles_insert_own`, `profiles_update_own` (unchanged, row-level, `auth.uid() = id`), `relrowsecurity` is true, and `information_schema.column_privileges` has no column-level grant for `authenticated`/`anon` on `profiles` that would differ for the new column
- SQL: the `profiles.id` FK to `auth.users` has `confdeltype = 'c'` (on delete cascade)
- Lint passes: `npm run lint`

---

## Phase 2: Doctor-advised reason in the protein module

### Overview

Widen the S-12 result type with a second withheld reason, add the opt-out wording constants and a composing function, and pin them in tests.

### Changes Required:

#### 1. Constants, reason and composing function

**File**: `src/lib/services/protein.ts`

**Intent**: Keep the opt-out's user-facing wording and behaviour next to the rule and guard it overrides, and give the dashboard one entry point. Extend the header comment to name decision 3.

**Contract**:

- `PROTEIN_OPT_OUT` (frozen):
  - `settingLabel` = `"My doctor has advised a different protein intake (for example because of kidney disease)"`
  - `consentStatement` = `"We store this answer only to hide the protein goal. You can change it at any time."`
  - `doctorAdvisedMessage` = `"You told us your doctor has advised a different protein intake, so we do not show a protein goal or protein-based meal suggestions. Please follow the advice of your doctor or dietitian about how much protein is right for you."`
- `ProteinWithheldReason = "low_weight" | "doctor_advised"`.
- `proteinTargetForProfile(input: { weightKg: number; doctorAdvisedDifferentProtein: boolean }, gramsPerKg: number = PROTEIN_RULE.gramsPerKg): ProteinTarget` — pure; when the flag is true returns `{ kind: "withheld", reason: "doctor_advised", message: PROTEIN_OPT_OUT.doctorAdvisedMessage }`; otherwise returns `proteinTargetForWeight(input.weightKg, gramsPerKg)`.
- `PROTEIN_GUARD` and `proteinTargetForWeight` unchanged.

#### 2. Unit tests

**File**: `src/lib/services/protein.test.ts`

**Intent**: Pin wording and composition; existing S-12 tests stay as they are.

**Contract**: new `describe` blocks covering:

- `PROTEIN_OPT_OUT.settingLabel`, `consentStatement`, `doctorAdvisedMessage` equal the exact strings above.
- Flag on at 45, 50, 70, 150 kg → `{ kind: "withheld", reason: "doctor_advised", message: PROTEIN_OPT_OUT.doctorAdvisedMessage }` (45 kg proves precedence over the low-weight guard).
- Flag on with rate 2.5 at 80 kg → still `doctor_advised` (cap never reached).
- Flag off at 45, 49.9, 50, 82.5 kg and with rate 2.5 at 80 kg → equals `proteinTargetForWeight` for the same inputs (low-weight withheld; 60 g; 99 g; 160 g capped).

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- `protein.test.ts` pins the exact `settingLabel`, `consentStatement` and `doctorAdvisedMessage` strings
- Existing `PROTEIN_GUARD` and `proteinTargetForWeight` tests pass unchanged (no edits to those `describe` blocks)

---

## Phase 3: Profile setting and dashboard wiring

### Overview

Let the user set the flag on `/profile`, persist it via `/api/profile`, and have the dashboard use `proteinTargetForProfile`.

### Changes Required:

#### 1. Profile API

**File**: `src/pages/api/profile.ts`

**Intent**: Accept and persist the yes/no answer, treating an absent field as "no".

**Contract**: form field `doctor_advised_different_protein`, value `"1"` when ticked, absent when not. Schema field: `null` or `"1"` → boolean (any other value fails validation with the existing redirect-on-error path). The `update` always writes `doctor_advised_different_protein`.

#### 2. Profile page and form

**Files**: `src/pages/profile.astro`, `src/components/profile/ProfileForm.tsx`

**Intent**: Show the setting, off by default, with the consent statement next to it.

**Contract**:

- `profile.astro` selects `doctor_advised_different_protein` and passes it as a `doctorAdvisedDifferentProtein: boolean` prop (default `false` when no row).
- `ProfileForm` renders, after dietary exclusions and before the success/error messages, a shadcn `Checkbox` `name="doctor_advised_different_protein" value="1"` as a controlled component (`useState` initialised from the prop, `onCheckedChange` sets it to `checked === true`, same as the dietary exclusion checkboxes), with `PROTEIN_OPT_OUT.settingLabel` as its label and `PROTEIN_OPT_OUT.consentStatement` as a paragraph directly beneath it, linked via `aria-describedby`. Both strings imported from `@/lib/services/protein`.

#### 3. Dashboard

**File**: `src/pages/dashboard.astro`

**Intent**: Compose the opt-out with the S-12 guard through the single result type.

**Contract**: `ProfileRow` and the `select` add `doctor_advised_different_protein`; `proteinTargetForWeight(weight)` is replaced by `proteinTargetForProfile({ weightKg: weight, doctorAdvisedDifferentProtein })` (default `false` if no row). The template is unchanged — the existing withheld branch renders the message.

### Success Criteria:

#### Automated Verification:

- Type check passes: `npx astro check`
- Lint passes: `npm run lint`
- Build passes: `npm run build`
- Unit tests pass: `npm test`
- curl `/profile` (local Supabase, `npm run preview`, throwaway user, flag off): HTML contains the exact `settingLabel` and `consentStatement` and a `doctor_advised_different_protein` control rendered unchecked (the checkbox button has `aria-checked="false"` and any hidden input has no `checked` attribute)
- curl POST `/api/profile` (with `Origin` header) with weight 70 and `doctor_advised_different_protein=1` → redirect to `/profile?success=1`; SQL shows the flag `true` for that user only
- curl `/dashboard` for that user (70 kg, dose today, flag on): whitespace-collapsed HTML contains the exact `doctorAdvisedMessage` and the S-11 notice and "Remove this dose", and contains no "Today&apos;s protein goal" heading, no "Meals for today", no `name="nausea"` input, no `84g`
- curl POST `/api/profile` with weight 70 and no `doctor_advised_different_protein` field → SQL shows the flag `false`; `/dashboard` shows `84g`, "Today&apos;s protein goal" and "Meals for today", and no `doctorAdvisedMessage`
- curl `/dashboard` at 45 kg with flag on shows `doctorAdvisedMessage` and not `PROTEIN_GUARD.lowWeightMessage`; at 45 kg with flag off shows `lowWeightMessage` (S-12 unchanged)
- Account deletion: with `SUPABASE_SERVICE_ROLE_KEY` set locally, POST `/api/account/delete` (`confirm=DELETE`) for a throwaway user with the flag on → SQL `select count(*) from profiles where id = '<user id>'` returns 0

#### Manual Verification:

- Browser check at phone width on `/profile`: label and consent statement read cleanly next to the checkbox, and the checkbox is keyboard-toggleable
- Browser check: ticking, saving, then visiting `/dashboard` shows the message box with no empty gap; unticking restores the goal and meal list

---

## Testing Strategy

### Unit Tests:

- Exact wording of the three new constants.
- Flag on withholds at every weight, including below 50 kg and with a cap-triggering rate.
- Flag off is identical to `proteinTargetForWeight`.

### Integration Tests:

- None automated; SQL and curl checks against local Supabase + preview in Phases 1 and 3.

### Manual Testing Steps:

1. `npx supabase start`, apply migrations, `npm run build`, `npm run preview` (temporary `.env`/`.dev.vars` as in S-12; delete afterwards).
2. Sign up a throwaway user, set weight 70, log a dose today; run the Phase 3 curl checks with the session cookie.
3. Toggle the flag on/off and at 45 kg; check dashboard output and SQL each time.
4. Delete the account and confirm the row is gone.
5. Browser: view `/profile` and `/dashboard` in both states at phone width.

## Performance Considerations

None; one extra boolean column read on two pages.

## Migration Notes

Additive and backward compatible: `not null default false` fills existing rows and the signup trigger keeps working. Rollback is `alter table public.profiles drop column doctor_advised_different_protein;` after reverting the app code.

## References

- Roadmap: `context/foundation/roadmap.md` — S-13
- Decisions: `context/foundation/protein-rule-sources.md` — "Decisions for S-12 and S-13", items 3 and 4
- Lessons: `context/foundation/lessons.md` — "Pin required clinical disclaimer wording with an automated check"; "Change SQL check constraints and their TS source together" (not applicable, see Key Discoveries)
- Prior change: `context/archive/2026-10-06-protein-target-guard/plan.md`
- Rule module: `src/lib/services/protein.ts:36-50`
- Profile schema and RLS: `supabase/migrations/20260924225536_create_profiles_table.sql`
- Dashboard: `src/pages/dashboard.astro:26-63`, `src/pages/dashboard.astro:153-245`
- Profile: `src/pages/api/profile.ts`, `src/pages/profile.astro`, `src/components/profile/ProfileForm.tsx`
- Account deletion: `src/pages/api/account/delete.ts`
- Auto-answered planning decisions: `context/changes/health-condition-opt-out/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Additive migration and profile type

#### Automated

- [x] 1.1 Migration applies cleanly on local Supabase: `npx supabase db reset` (or `npx supabase migration up`) exits 0 — d8eabb3
- [x] 1.2 SQL: new column is boolean, not null, default false, and pre-existing rows read false — d8eabb3
- [x] 1.3 SQL: `profiles` RLS policies unchanged and no column-level grants differ for the new column — d8eabb3
- [x] 1.4 SQL: `profiles.id` FK has `confdeltype = 'c'` (on delete cascade) — d8eabb3
- [x] 1.5 Lint passes: `npm run lint` — d8eabb3

### Phase 2: Doctor-advised reason in the protein module

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 8e9aa20
- [x] 2.2 Lint passes: `npm run lint` — 8e9aa20
- [x] 2.3 `protein.test.ts` pins the exact `settingLabel`, `consentStatement` and `doctorAdvisedMessage` strings — 8e9aa20
- [x] 2.4 Existing `PROTEIN_GUARD` and `proteinTargetForWeight` tests pass unchanged — 8e9aa20

### Phase 3: Profile setting and dashboard wiring

#### Automated

- [x] 3.1 Type check passes: `npx astro check` — 4d2368c
- [x] 3.2 Lint passes: `npm run lint` — 4d2368c
- [x] 3.3 Build passes: `npm run build` — 4d2368c
- [x] 3.4 Unit tests pass: `npm test` — 4d2368c
- [x] 3.5 curl `/profile` shows the exact label and consent statement with an unchecked control — 4d2368c
- [x] 3.6 curl POST `/api/profile` with the flag sets it true for that user only — 4d2368c
- [x] 3.7 curl `/dashboard` with the flag on shows the doctor-advised message and no goal or meal list — 4d2368c
- [x] 3.8 curl POST `/api/profile` without the field sets the flag false and restores the goal state — 4d2368c
- [x] 3.9 curl `/dashboard` at 45 kg: flag on shows doctor-advised message; flag off shows low-weight message — 4d2368c
- [x] 3.10 Account deletion removes the profile row with the flag — 4d2368c

#### Manual

- [ ] 3.11 Browser check at phone width on `/profile`: label and consent statement read cleanly; checkbox keyboard-toggleable
- [ ] 3.12 Browser check: tick, save, dashboard shows message without gap; untick restores goal and meal list
