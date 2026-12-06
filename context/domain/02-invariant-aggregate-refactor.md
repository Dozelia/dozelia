---
title: "Profile plan settings: one guardian for the meal-plan inputs"
created: 2026-12-06
type: refactor-plan
inputs:
  - context/domain/domain-distillation.md
  - context/domain/evidence/3-code-rules.md
---

# Profile plan settings: one guardian for the meal-plan inputs

A refactor **plan**. No production code changes here. Identifiers with an `R-`, `D-` or `T-` prefix refer to `context/domain/domain-distillation.md`.

## 0. Context

- **Product rules.** The PRD's business logic says the meal plan is narrowed by "wykluczenia żywieniowe z profilu użytkownika (zawężają pulę możliwych posiłków)" (`context/foundation/prd.md:148-149`). FR-006 must respect them (`:104-106`). The protein rule must never apply the general target "to someone with kidney disease" (`context/foundation/protein-rule-sources.md:19`). The opt-out is the only way the app knows this (`:43`).
- **Stack and layers.**
  - Astro SSR pages that load their data in frontmatter (`src/pages/*.astro`).
  - Form-post API routes that redirect with `?error=` or `?success=` codes (`src/pages/api/**`).
  - Pure services in `src/lib/services/`. Page loaders already live there too: `loadDashboard`, `src/lib/services/dashboard.ts:56`.
  - Supabase Postgres with RLS and triggers (`supabase/migrations/`).
  - React islands for forms (`src/components/profile/ProfileForm.tsx`).
  - There is no domain layer. Rules are functions plus database guards.
- **Discipline.** Test-first through hermetic route-handler tests (`src/test/routes/`, cookbook §6.6 of `context/foundation/test-plan.md`), pgTAP (`supabase/tests/database/`) and Vitest units. "Every new test must be seen to fail once" (CLAUDE.md, How we test).

## 1. Business invariants found

| id       | invariant                                                                                                                                             | source                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| R-01     | One account's health data is never visible to another                                                                                                 | `context/foundation/prd.md:55-56`                                                               |
| R-02     | A wrong or doubled dose can be corrected without the cycle day and plan drifting for good                                                             | `context/foundation/prd.md:57-58`                                                               |
| R-03     | No second dose of the same drug on the same date                                                                                                      | `context/foundation/roadmap.md:264`                                                             |
| R-04     | A dose needs a drug and a date, and the date is not in the future                                                                                     | `context/foundation/prd.md:71`                                                                  |
| R-05     | The cycle day follows the drug's rule and never wraps to day 1                                                                                        | `context/foundation/prd.md:92-94`, `context/foundation/roadmap.md:280`                          |
| **R-06** | **The meal plan respects the profile's exclusions, and the doctor's protein opt-out wins. Both change only when the user deliberately changes them.** | `context/foundation/prd.md:104-106,148-149`, `context/foundation/protein-rule-sources.md:19,43` |
| R-07     | Protein target 1.2 g/kg, withheld below 50 kg, capped at 2.0 g/kg                                                                                     | `context/foundation/protein-rule-sources.md:16-18,41-42`                                        |
| R-08     | The latest weight entry drives the target; the profile weight is the fallback                                                                         | `context/archive/2026-10-12-protein-target-from-log/plan-brief.md:21`                           |
| R-09     | Nausea is marked for today in Warsaw only                                                                                                             | `context/archive/2026-10-12-nausea-day-log/plan-brief.md:21`                                    |
| R-10     | No sharing without explicit consent                                                                                                                   | `context/foundation/prd.md:131-133`                                                             |
| R-11     | A share link's lifetime, expiry and ending are set by the database; ending cannot be undone                                                           | `context/archive/2026-10-15-summary-share-link/plan-brief.md:26-27`                             |
| R-12     | Creation of share links is capped at or below the list that can end them                                                                              | `context/foundation/lessons.md:79`                                                              |
| R-13     | A failed read is never shown as "none"                                                                                                                | `context/archive/2026-10-12-nausea-next-to-dose/plan-brief.md:26`                               |
| R-14     | Deleting the account removes all of its data                                                                                                          | `context/foundation/prd.md:136-137`                                                             |
| —        | An update that changes 0 rows is an error, never success (engineering rule over all writes)                                                           | `context/foundation/test-plan.md:196`                                                           |

## 2. Classification and choice

The three axes:

- **(a) Core?** H means a Core subdomain and on the path of the product's key insight; M means Supporting or a guardrail; L means Generic.
- **(b) Smeared?** How many files or layers the rule lives in.
- **(c) Enforcement:** how well the code guards the rule today.

| id       | (a) core                                                                         | (b) smeared                                                                                                           | (c) enforcement                                                                                                       |
| -------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| R-02     | H (guardrail of the Core journal)                                                | 4 layers: query, service, routes, db trigger                                                                          | enforced by derivation; open decision on multiple drugs                                                               |
| R-03     | H                                                                                | db trigger + error map                                                                                                | enforced for new writes; old rows tolerated by design                                                                 |
| R-04     | H                                                                                | zod + form                                                                                                            | enforced, hard (app)                                                                                                  |
| R-05     | H                                                                                | `cycle.ts`, `drugs.ts`                                                                                                | enforced, unit- and mutation-tested                                                                                   |
| **R-06** | **H**: the nutrition plan is the key insight (`context/foundation/prd.md:28-31`) | **5 places in 4 layers**: db value check, page loader, form island, route, plus a second loader in the dashboard (§3) | **contradicted**: a read failure followed by a save silently clears both settings, and a 0-row update reports success |
| R-07     | H                                                                                | `protein.ts`                                                                                                          | enforced (pure, unit-pinned)                                                                                          |
| R-08     | H                                                                                | `weights.ts`                                                                                                          | enforced                                                                                                              |
| R-09     | M                                                                                | route + PK                                                                                                            | enforced, hard (app)                                                                                                  |
| R-10     | M                                                                                | zod only                                                                                                              | declared (not recorded)                                                                                               |
| R-11     | M                                                                                | db triggers + RPC                                                                                                     | enforced (data)                                                                                                       |
| R-12     | M                                                                                | —                                                                                                                     | ignored                                                                                                               |
| R-13     | M                                                                                | pages                                                                                                                 | contradicted on `/weight`                                                                                             |
| R-14     | L                                                                                | FK cascades                                                                                                           | enforced                                                                                                              |

**Choice: R-06.** It is the only invariant that is both on the Core path (H) and _contradicted_. Its failure is silent. The user gets the general meal list and the general protein target again: a vegan sees meat meals, and a person whose doctor advised a different intake for kidney disease sees 1.2 g/kg. No error is shown, and the page says "saved". R-13 has the same failure pattern but lives in a Supporting area. R-12 is ignored, but it protects a privacy control on a non-Core surface.

## 3. Diagnosis: where R-06 lives today

| layer         | place                                                                                                                                                                                                    | what it does                                                                                                                                                                                                                                                                                             | verdict                                                                                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| persistence   | `supabase/migrations/20260924225536_create_profiles_table.sql:1-6`; `20260927071356_widen_dietary_exclusions.sql:4-6`; `20261006120000_add_doctor_advised_different_protein.sql:4`                       | checks the allowed exclusion values; stores the flag                                                                                                                                                                                                                                                     | guards the **value set** only. Nothing tells a deliberate `[]` from an accidental one; no version or timestamp                                                                 |
| persistence   | `…create_profiles_table.sql:13-15,32-46` (backfill + `on_auth_user_created` trigger)                                                                                                                     | every user has exactly one profile row                                                                                                                                                                                                                                                                   | guarantees the row exists, so "no row" is an anomaly                                                                                                                           |
| persistence   | `…create_profiles_table.sql:17-30` (RLS: select, insert, update own; no delete)                                                                                                                          | owner-only                                                                                                                                                                                                                                                                                               | enforced                                                                                                                                                                       |
| page loader   | `src/pages/profile.astro:24-45`                                                                                                                                                                          | `.single()` read; on `PGRST116` _or any other error_, keeps the defaults `weight = null`, `dietaryExclusions = []`, `doctorAdvisedDifferentProtein = false` (`:12-15`) and renders the editable form; comment: "falls back to the empty form deliberately (no clinical figure depends on it)" (`:30-31`) | **error swallowed into a believable state**. The comment's premise is wrong: the exclusions and the opt-out feed the plan and the target                                       |
| UI island     | `src/components/profile/ProfileForm.tsx:111` (`<form method="POST" action="/api/profile">`), checkboxes `:150-171`                                                                                       | submits all four fields; an unticked box is simply absent                                                                                                                                                                                                                                                | **the client is the only "guard"**: whatever the form shows is what gets written                                                                                               |
| route         | `src/pages/api/profile.ts:9-14` (schema), `:50-58` (`update({ weight, goal_weight, dietary_exclusions, doctor_advised_different_protein }).eq("id", user.id)`), `:66` (`redirect("/profile?success=1")`) | full overwrite, no precondition on the stored state, no row count                                                                                                                                                                                                                                        | **does not enforce**. It trusts the request, accepts a form built from a failed read, and reports success on 0 rows, against the rule at `context/foundation/test-plan.md:196` |
| second loader | `src/lib/services/dashboard.ts:69-72` (same select), `:128-136` (`showPlan` hidden when `failed.profile`)                                                                                                | the dashboard reads the same row with its own query                                                                                                                                                                                                                                                      | consistent (hides the plan on failure), but the select string is duplicated (`dashboard.ts:71` and `profile.astro:27`)                                                         |
| consumers     | `src/lib/services/mealplan.ts:39` (`exclusions.every(... meal.dietary_tags.includes(...))`), `src/lib/services/protein.ts:58-77`                                                                         | use whatever is stored                                                                                                                                                                                                                                                                                   | correct on their own; garbage in, garbage out                                                                                                                                  |

How the rule breaks:

1. A transient read error on `/profile` makes the page log the error and show the empty form (`src/pages/profile.astro:32-38`).
2. The user corrects their weight and presses save.
3. `/api/profile` writes `dietary_exclusions = []` and `doctor_advised_different_protein = false` and redirects with `success=1`.
4. The dashboard now builds the plan without exclusions and shows the general protein target.

The same overwrite happens with two tabs: tab A saves exclusions, and tab B, loaded before that save, saves weight only. That is a lost update with no warning.

No test covers it. There is no `src/test/routes/profile.route.test.ts`, and the profile is not in `stryker.config.json`.

## 4. Design: the guardian aggregate

**Aggregate root: `ProfileSettings`**, one per account. Identity is the user id. It holds `weightKg`, `goalWeightKg`, `exclusions`, `doctorAdvisedDifferentProtein` and a `version`.

**Invariant, as the aggregate states it:** the plan settings are replaced only by an edit made against the version the user saw. An edit without a version, or against a version that is no longer current, or against a missing row, is refused and changes nothing.

It follows the project's convention: a module in `src/lib/services/`, pure parsing plus a small repository that takes the Supabase client as a parameter (like `loadDashboard`). No classes beyond the error type.

### 4.1 Types and domain errors

```ts
// src/lib/services/profile.ts  (new)
export interface ProfileSettings {
  weightKg: number | null;
  goalWeightKg: number | null;
  exclusions: DietaryExclusion[];
  doctorAdvisedDifferentProtein: boolean;
  version: string; // profiles.updated_at as returned by the db, opaque to callers
}

export type ProfileErrorCode =
  | "profile_not_loaded" // edit has no version: the form was not built from stored settings
  | "profile_conflict" // 0 rows: version is stale or the row is missing
  | "profile_load_failed"; // read failed or the row is missing on load

export class ProfileDomainError extends Error {
  constructor(
    readonly code: ProfileErrorCode,
    readonly cause?: unknown,
  ) {
    super(code);
  }
}
```

### 4.2 Domain methods (preconditions → result or named error)

```ts
// Parse a posted edit. Precondition: a version is present. Validation codes stay as today (weight_format, weight_range, invalid_input).
export const ProfileEditSchema = z.object({
  version: z.string().min(1, "profile_not_loaded"),
  weight: WeightKgSchema,
  goal_weight: z.union([z.literal(""), WeightKgSchema]),
  dietary_exclusions: z.array(z.enum(DIETARY_EXCLUSIONS)),
  doctor_advised_different_protein: z.union([z.null(), z.literal("1")]).transform((v) => v === "1"),
});
export type ProfileEdit = z.infer<typeof ProfileEditSchema>;

// pseudocode
function parseProfileEdit(form: FormData): ProfileEdit
  result = ProfileEditSchema.safeParse(read fields incl. getAll("dietary_exclusions"))
  if (!result.success) -> throw validation code (version missing -> ProfileDomainError("profile_not_loaded"))
  return result.data
```

`DIETARY_EXCLUSIONS` becomes the single TS tuple behind `DietaryExclusion` and the schema. Today the enum is spelled out inline in the route (`src/pages/api/profile.ts:12`); see `context/foundation/lessons.md:9`, "change the SQL check constraint and its TS source of truth" together.

### 4.3 Repository: load and save in one place

```ts
const PROFILE_COLUMNS = "weight, goal_weight, dietary_exclusions, doctor_advised_different_protein, updated_at";

// Replaces profile.astro:24-45 and dashboard.ts:69-72.
async function loadProfileSettings(supabase, userId): Promise<ProfileSettings>
  { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).single()
  if (error) throw new ProfileDomainError("profile_load_failed", error)   // PGRST116 included: the signup trigger guarantees a row
  return toSettings(data)                                                 // version = data.updated_at

// The only writer of these four columns.
async function saveProfileEdit(supabase, userId, edit: ProfileEdit): Promise<ProfileSettings>
  { data, error } = await supabase.from("profiles")
     .update({ weight, goal_weight, dietary_exclusions, doctor_advised_different_protein })
     .eq("id", userId)
     .eq("updated_at", edit.version)          // compare-and-set: precondition and write in ONE statement
     .select(PROFILE_COLUMNS)
  if (error) throw error                      // route maps to save_failed and logs the code
  if (data.length === 0) throw new ProfileDomainError("profile_conflict")
  return toSettings(data[0])
```

**Atomicity.** The precondition (the version still matches) and the write are one `UPDATE … WHERE id = $1 AND updated_at = $2`. Postgres evaluates and applies it atomically under the row lock, so no explicit transaction is needed. The version must change on every write, so the database stamps it:

```sql
-- supabase/migrations/<ts>_profiles_updated_at.sql  (new)
alter table public.profiles add column updated_at timestamptz not null default now();
create function public.profiles_set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := clock_timestamp();   -- always the db's time; a client value is overwritten
  return new;
end $$;
create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.profiles_set_updated_at();
```

It uses `clock_timestamp()`, not `now()`, so two updates in one transaction still get different versions. RLS is unchanged.

### 4.4 Thin page and route

```ts
// src/pages/api/profile.ts  (after): parse → method → map
POST = async (context) => {
  guard supabase / user as today
  try {
    const edit = parseProfileEdit(await context.request.formData())
    await saveProfileEdit(supabase, user.id, edit)
    return redirect("/profile?success=1")
  } catch (e) {
    if (e instanceof ProfileDomainError) { console.error("profile save refused", { code: e.code }); return redirect(`/profile?error=${e.code}`) }
    if (isValidationCode(e)) return redirect(`/profile?error=${e}`)
    console.error("profile update failed", { code: e.code, message: e.message }); return redirect("/profile?error=save_failed")
  }
}
```

```astro
---
// src/pages/profile.astro  (after)
let settings: ProfileSettings | null = null;
let loadFailed = false;
try { settings = await loadProfileSettings(supabase, user.id) }
catch (e) { log code; loadFailed = true }
---
{loadFailed ? <Alert>{ERROR_MESSAGES.profile_load_failed}</Alert>    {/* no editable form: fail fast */}
            : <ProfileForm {...settings} version={settings.version} … />}
```

`ProfileForm.tsx` renders `<input type="hidden" name="version" value={version} />`.

The dashboard calls `loadProfileSettings` and keeps `failed.profile` from the thrown error. Its visibility rule (`dashboard.ts:136`) is unchanged.

**Enforcement moves from client to server.** Today the form's contents are the rule. After the change, the server refuses any edit not made against the stored version, whatever the client sends: a crafted post, a form from a failed load, or a stale tab.

**New messages in `ERROR_MESSAGES`** (`src/lib/errors.ts:4`), Polish, wording to be approved:

- `profile_load_failed`: "Nie udało się wczytać profilu. Odśwież stronę.";
- `profile_not_loaded`: "Profil nie został wczytany. Odśwież stronę i spróbuj ponownie.";
- `profile_conflict`: "Profil zmienił się w innym oknie. Odśwież stronę, aby zobaczyć aktualne dane."

## 5. Before / after, plan, tests

### 5.1 Before / after

| place                                 | before                               | after                                                                                             |
| ------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| `profiles` table                      | no version; any update overwrites    | `updated_at` stamped by the db on every update; it is the edit's precondition                     |
| `src/pages/profile.astro:24-45`       | any read error → empty editable form | read through `loadProfileSettings`; error → alert, no form                                        |
| `ProfileForm.tsx:111`                 | posts what it shows                  | also posts `version`; still the UI, no longer the guard                                           |
| `src/pages/api/profile.ts:9-14`       | own inline schema and enum           | `ProfileEditSchema` from the service, enum from one tuple                                         |
| `src/pages/api/profile.ts:50-66`      | blind update, `success=1` on 0 rows  | `saveProfileEdit` compare-and-set; 0 rows → `profile_conflict`; no version → `profile_not_loaded` |
| `src/lib/services/dashboard.ts:69-72` | its own copy of the select           | `loadProfileSettings` (one column list)                                                           |
| `mealplan.ts`, `protein.ts`           | unchanged                            | unchanged: they now only ever receive settings the user deliberately saved                        |

### 5.2 Phases

The project runs each change through new → research → plan → implement or TDD, and new tests must be seen to fail first.

1. **Version in the database** (test-first, pgTAP). Write `supabase/tests/database/profiles_version.test.sql` first:
   - an update changes `updated_at`;
   - a client-supplied `updated_at` is overwritten;
   - two updates in one transaction get different values;
   - RLS still refuses another user's row.

   Then the migration. Prove it fails once by dropping the trigger. Command: `npm run test:db`.

2. **Aggregate and route** (test-first, `/10x-tdd`). Write `src/test/routes/profile.route.test.ts` with the §6.6 harness, then `src/lib/services/profile.ts` plus a unit test, then the thin route. Prove it: restore the blind update and watch exactly the conflict test go red.
3. **Page fails fast.** Move the load into `loadProfileSettings` and render the alert instead of the form. Add the hidden `version` to `ProfileForm`. Test the loader with the stub, following the §6.6 "Pages" rule. Extend the existing browser flow, so that `tests/e2e/first-session.spec.ts`, which sets the weight on `/profile`, still saves. Add a repo-scan or unit check that the page renders no `<form` when loading failed.
4. **One loader.** Switch `loadDashboard` to `loadProfileSettings`. Its existing tests in `src/lib/services/dashboard.test.ts` must stay green unchanged.
5. **Records.**
   - Update test-plan R6: `/profile` closed.
   - Add `profile.ts` to `stryker.config.json` `mutate`, because it now carries a rule.
   - Add a glossary row: "version" belongs to the profile.
   - Add a lessons entry if review finds a new pattern.

Phases 1 and 2 are test-first. Phase 3 is test-first for the loader; the page change itself is verified by the E2E spec and by hand.

### 5.3 Test cases for the invariant

Legal:

- L1. Load succeeds; save with the loaded version → `success=1`, all four values stored, a new version returned.
- L2. The user unticks every exclusion and clears the opt-out on a loaded form → saved as `[]` and `false`. A deliberate empty state is legal.
- L3. Two saves one after another, each from a freshly loaded page → both succeed.
- L4. A save with an unchanged weight but a changed exclusion → only the intended values change, and the version moves.

Illegal (each leaves the row unchanged, checked by reading it back or by the stub recording no second write):

- I1. A post without `version` (a form from a failed load, or a crafted request) → `profile_not_loaded`, logged.
- I2. A post with a stale version (another tab saved in between) → `profile_conflict`, logged; the newer values survive.
- I3. A post for a missing profile row → `profile_conflict`, never `success=1`.
- I4. The database update errors → `save_failed`, logged with the code (existing behaviour kept).
- I5. Page load fails (any code, including `PGRST116`) → alert shown, no editable form, nothing a user could save.
- I6. An exclusion outside the allowed set → validation error before any write (existing).
- I7. A client-supplied `updated_at` in the update payload → ignored; the database stamps its own (pgTAP).

### 5.4 Load-bearing names

The project has no contract registry (`docs/reference/contract-surfaces.md` does not exist). These names become contracts and should be recorded if one is created:

- column `profiles.updated_at` and trigger `profiles_set_updated_at`;
- form field `version` on `POST /api/profile`;
- error codes `profile_load_failed`, `profile_not_loaded`, `profile_conflict`;
- module `src/lib/services/profile.ts` with `loadProfileSettings`, `saveProfileEdit`, `ProfileEditSchema`, `ProfileDomainError`;
- tuple `DIETARY_EXCLUSIONS`, kept in step with `dietary_exclusions_allowed_values` per `context/foundation/lessons.md:9`.

## Open points for the plan

- Polish wording of the three messages needs the usual native-speaker read (`context/foundation/roadmap.md:225`).
- Hosted Supabase must get the migration before the route that sends `version` is deployed. Otherwise every save returns `profile_conflict`. Order the deploy migration-first.
- Out of scope here:
  - `/weight`'s fake empty state (R-13). Same pattern, separate change; it is the remaining part of `page-load-error-states`.
  - The share-link cap (R-12).
