# Profile Weight and Goal Weight — Plan Brief

> Full plan: `context/changes/profile-weight-goal/plan.md`

## What & Why

Let a signed-in user view and set their weight and optional goal weight on a new `/profile` page. This is roadmap slice S-01 — it turns the already-migrated `profiles.weight`/`goal_weight` columns into a real input, which the north star (S-03, daily protein-target calculation) needs to compute a real number instead of a placeholder.

## Starting Point

F-01 already landed and is archived: `public.profiles(weight, goal_weight, dietary_exclusions)` exists with RLS scoped to the owning user, and `src/types.ts` already exports a matching `Profile` type. No UI or API route exists yet for any of this — `dashboard.astro` is the only protected page today, and it's a welcome + sign-out stub.

## Desired End State

A signed-in user visits `/profile`, sees their current weight and goal weight (blank if never set), and can submit new values within a sane range. Valid input persists and survives a refresh; invalid input (out of range, or more than 1 decimal place) is rejected with a visible error and the stored value is untouched.

## Key Decisions Made

| Decision          | Choice                                                             | Why (1 sentence)                                                                                                     |
| ----------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| Page placement    | New dedicated `/profile` page                                      | Keeps the dashboard free for its real future job (dose log + meal plan, S-03) and gives S-02/S-05 a natural home too |
| Validation bounds | 30–300 kg, up to 1 decimal, weight required / goal weight optional | Catches obvious data-entry errors (a typo like 7250 or 0.5) without presuming a direction of weight change           |
| Save feedback     | Redirect + `?success=1` / `?error=...`                             | Matches the existing signin/signup convention exactly — no new pattern introduced for a two-field form               |
| Update semantics  | One form, both fields always submitted together                    | One UPDATE statement; the two fields are always read together downstream in the protein-target calculation           |

## Scope

**In scope:**

- `POST /api/profile` route: zod-validated weight/goal_weight, persisted via the RLS-scoped Supabase client
- `/profile` page, pre-filled from the stored row
- `ProfileForm` React island, following the existing `SignInForm`/`FormField`/`SubmitButton`/`ServerError` pattern
- `/profile` added to middleware's protected routes
- "Edit profile" link from `/dashboard`

**Out of scope:**

- Dietary exclusions UI (S-02 — may extend this same page later)
- Any JSON API / client-side `fetch()` pattern (reusing the existing redirect convention instead)
- A new test framework — none exists in this repo yet
- Any relational rule between weight and goal weight (e.g. goal must be lower)

## Architecture / Approach

Two phases, following the codebase's `backend → API → UI` shape since the data model (F-01) already exists: first the `/api/profile` route and its validation (the only genuinely new logic here), then the page and form that drive it — a straight copy of the existing auth-form pattern.

## Phases at a Glance

| Phase                                            | What it delivers                                                                                     | Key risk                                                                                                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| 1. Profile update API route                      | `POST /api/profile`: validates and persists weight/goal_weight; `/profile` added to protected routes | Decimal-precision validation via zod's `multipleOf` is float-unreliable — plan uses a regex-then-coerce approach instead |
| 2. Profile page, form UI, and dashboard nav link | `/profile` page + `ProfileForm` + dashboard link                                                     | Low — copies an existing, working form pattern verbatim                                                                  |

**Prerequisites:** F-01 (`profile-domain-foundation`) already archived/done — `profiles` table, RLS, and the `Profile` type all exist.
**Estimated effort:** ~1 session across 2 phases — small, well-scoped slice with no new architecture.

## Open Risks & Assumptions

- The 30–300 kg range and 1-decimal precision are a plan-level judgment call, not stated in the PRD — may need tuning once real users hit the edges.
- No relational constraint between weight and goal weight is intentional (confirmed in planning); revisit if S-03's protein-target logic later needs one.

## Success Criteria (Summary)

- A signed-in user can view and set their weight and optional goal weight from `/profile`
- Out-of-range or malformed input is rejected with a visible error; valid input persists across reloads
- S-03 (north star) can now compute a real protein target instead of a placeholder
