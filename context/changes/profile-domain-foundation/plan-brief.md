# Profile Domain Foundation — Plan Brief

> Full plan: `context/changes/profile-domain-foundation/plan.md`

## What & Why

Add a `profiles` table (weight, goal weight, dietary exclusions) with RLS and an auto-provisioning trigger. This is the roadmap's F-01 foundation slice — schema-only, not user-visible on its own — that lets S-01 (weight input) and S-02 (dietary exclusions input) proceed in parallel without a migration collision.

## Starting Point

The repo has no `supabase/migrations/` directory, no `profiles` table, and no `src/types.ts`. Auth (signup/signin/signout, session middleware) is fully wired against `auth.users`, but nothing provisions any related row on signup.

## Desired End State

Every new signup automatically gets a `profiles` row (weight/goal_weight null, dietary_exclusions empty) that only that user can read or write, plus a `Profile` TypeScript type in `src/types.ts` that S-01 and S-02 both import.

## Key Decisions Made

| Decision                      | Choice                                                                  | Why (1 sentence)                                                                                        |
| ----------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Row provisioning              | DB trigger on `auth.users` INSERT                                       | Guarantees every user has exactly one profile row, so S-01/S-02 can UPDATE instead of insert-or-update. |
| `dietary_exclusions` shape    | `text[]` with CHECK enum (`lactose_intolerance`, `vegetarian`, `vegan`) | Matches PRD's "basic" framing; S-03's meal filter can trust the values with no defensive parsing.       |
| `weight` / `goal_weight` type | `numeric(5,2)`, kilograms, nullable                                     | kg is standard for the Polish market; nullable models an incomplete profile.                            |
| `src/types.ts` scope          | Created now, not deferred to S-01/S-02                                  | Prevents two parallel slices from independently inventing diverging type shapes.                        |
| RLS operations                | SELECT/INSERT/UPDATE only, no DELETE                                    | Deletion is owned by S-05 via `ON DELETE CASCADE` from `auth.users`; PRD has no standalone-delete case. |

## Scope

**In scope:** `profiles` table migration, RLS policies, signup trigger, `Profile`/`DietaryExclusion` types in `src/types.ts`.

**Out of scope:** any UI for setting these fields (S-01/S-02), meal-plan logic reading them (S-03), a DELETE policy, unit conversion, or widening the exclusions list beyond the PRD's named examples.

## Architecture / Approach

Single migration (`supabase/migrations/20260924225536_create_profiles_table.sql`) creates the table, RLS policies, and a `SECURITY DEFINER` trigger function that fires `AFTER INSERT ON auth.users`. A second, independent change adds the matching `Profile` type to `src/types.ts` (raw Supabase row shape — snake_case, no DTO mapping layer).

## Phases at a Glance

| Phase                  | What it delivers                                          | Key risk                                                           |
| ---------------------- | --------------------------------------------------------- | ------------------------------------------------------------------ |
| 1. Schema/trigger/RLS  | `profiles` table, auto-provisioning trigger, RLS policies | First migration in the repo — no local precedent to verify against |
| 2. Shared Profile type | `Profile`/`DietaryExclusion` types in `src/types.ts`      | Low — pure type addition, no runtime behavior                      |

**Prerequisites:** Local Supabase (`npx supabase start`, Docker running) for verification.
**Estimated effort:** ~1 session, 2 phases.

## Open Risks & Assumptions

- Assumes the CHECK-constrained 3-value exclusion list is enough for S-02's MVP scope; widening it later is a small follow-up migration, not a redesign.
- Assumes `numeric(5,2)` kg is the right unit/precision — no lb support, matching PRD's Polish-market scope.

## Success Criteria (Summary)

- Every new signup gets exactly one `profiles` row automatically, visible only to that user.
- `dietary_exclusions` rejects values outside the allowed set at the database layer.
- `npx astro check` and `npm run lint` pass with the new `Profile` type in place.
