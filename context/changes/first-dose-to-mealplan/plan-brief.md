# First Dose to Meal Plan — Plan Brief

> Full plan: `context/changes/first-dose-to-mealplan/plan.md`

## What & Why

Let a signed-in user log a dose/injection and immediately see, on the same screen, today's cycle-day-matched meal plan (protein goal + concrete meals, respecting their dietary exclusions), with a "today nausea" toggle. This is the PRD's only written user story (US-01) and the roadmap's north star — the smallest end-to-end slice that proves the product's core hypothesis: a GLP-1-therapy-aware meal plan beats a generic calorie-deficit tool.

## Starting Point

No dose or meal-plan schema exists yet — only `profiles` (weight, goal_weight, dietary_exclusions) from F-01/S-01/S-02. `dashboard.astro` is a placeholder page with nothing worth preserving. The established pattern to extend: an Astro page queries Supabase directly, a React island renders a native form, an API route validates with `zod` and redirects back to the same page.

## Desired End State

A user with a weight set in their profile logs a dose (drug + date) on `/dashboard` and, on the same page after submit, sees their cycle day, today's protein-gram goal, and a short list of meals that meet it without violating their exclusions. Toggling "today nausea" narrows that list to lighter options. They can remove a wrong dose entry to correct it.

## Key Decisions Made

| Decision                | Choice                                                       | Why (1 sentence)                                                                                                                         |
| ----------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Meal data source        | Static seeded catalog, behind one service module             | Fits the 3-week timeline with no external dependency; the service-module seam allows a future API swap without an actual integration now |
| Cycle-day formula       | Days since last dose, 1–7, resets each dose                  | Matches the weekly Ozempic injection rhythm (appetite suppression peaks early, eases by day 6–7)                                         |
| Protein-goal formula    | `weight_kg × 1.2`, rounded                                   | Lower end of the clinical muscle-preservation range; simple and reachable                                                                |
| Screen placement        | Rebuilt `dashboard.astro` in place                           | It's the PRD's primary post-login screen and the placeholder has nothing to preserve                                                     |
| Atomic reveal mechanism | Native form `POST` + redirect (no client fetch)              | Matches the existing convention (`ProfileForm`), meets "same screen, no separate navigation" for free                                    |
| Dose correction         | Delete the wrong row directly (no PATCH/update endpoint)     | Satisfies the NFR guardrail's literal wording without an extra route                                                                     |
| Duplicate same-day dose | Allowed, no special handling — most recent row wins          | Minimal logic; correctable after the fact via deletion                                                                                   |
| Nausea filtering        | Tag on the same meal catalog (`nausea_friendly` boolean)     | One source of truth instead of a duplicated second catalog                                                                               |
| Meal detail             | Name + protein grams + one-line description, no recipe steps | Matches "concrete meals" literally while staying seedable by hand in the timeline                                                        |
| Drug scope              | Ozempic only this pass (`drug` fixed)                        | Roadmap's Open Question #1 allows starting with one drug's schedule; avoids silently-wrong math for Mounjaro/Wegovy                      |
| Automated testing       | None — manual verification only                              | Consistent with S-01/S-02 precedent; no new test runner under the 3-week deadline                                                        |

## Scope

**In scope:** `doses` + `meals` tables with RLS, seeded meal catalog, `POST /api/doses` (create) and `POST /api/doses/delete` (remove), pure cycle-day/protein-goal/meal-filter functions, rebuilt `dashboard.astro` with dose-log form, plan display, and nausea toggle.

**Out of scope:** Mounjaro/Wegovy schedules, nausea history/audit log, dose PATCH/update, external nutrition API integration, recipe steps/ingredients, automated tests, tapering plan (S-04), account deletion (S-05), same-day duplicate warnings.

## Architecture / Approach

Same SSR pattern as `/profile`: `dashboard.astro` queries `profiles`/`doses`/`meals` directly in frontmatter, computes cycle day / protein goal / filtered meal list via pure functions in `src/lib/services/mealplan.ts`, and renders three states (no weight, no dose, full plan). Mutations (`POST /api/doses`, `POST /api/doses/delete`) redirect back to `/dashboard`, so the meal plan reappears via a fresh server render — no client-side state or fetch.

## Phases at a Glance

| Phase                   | What it delivers                                                | Key risk                                                                               |
| ----------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1. Domain schema        | `doses` + `meals` tables, RLS, seeded catalog, types            | Seed catalog must have enough variety to survive combined exclusion + nausea filtering |
| 2. Business logic + API | Cycle-day/protein/filter functions, dose create + delete routes | Cycle-day formula correctness (verified against a back-dated row)                      |
| 3. Dashboard UI         | Dose-log form, meal-plan display, nausea toggle, dose removal   | Meeting the 1-2s NFR on the save→plan round trip                                       |

**Prerequisites:** S-01 (weight) and S-02 (dietary exclusions) — both archived and done.
**Estimated effort:** ~3 sessions across 3 phases (largest slice by FR count in the milestone).

## Open Risks & Assumptions

- FR-004's cycle-day rule is only accurate for Ozempic; Mounjaro/Wegovy remain an open roadmap question (Open Question #1) — FR-004 isn't "fully implemented" until those are added.
- The 1–2s NFR is verified manually by feel, not measured — Cloudflare Workers SSR is expected to comfortably clear it, but no automated timing check exists.
- Seed meal catalog is authored by hand; if variety turns out thin for some exclusion/nausea combination, a follow-up seed-data patch may be needed before this counts as fully done.

## Success Criteria (Summary)

- A user can log a dose and see a correct, exclusion-respecting meal plan on the same screen with no extra navigation.
- The nausea toggle correctly narrows the meal list without losing the logged dose.
- A wrong dose entry can be removed and re-logged without permanently desyncing the cycle day.
