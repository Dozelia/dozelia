# Save the nausea day — Plan Brief

Full plan: [plan.md](plan.md). Roadmap S-38, PRD MS-02 / FR-007.

## What and why

The dashboard's "Mam dziś nudności" checkbox lives only in the page address, so it is forgotten on the next visit. This slice stores it per day, so the choice is remembered for that day and the meal plan follows it.

## Starting Point

- `dashboard.astro` reads `?nausea=1` and `filterMeals` already narrows to light meals; no meal logic changes.
- `weight_entries` (S-36) is the pattern for table, RLS, route, copy and pgTAP proofs.
- Dates must come from `todayInWarsaw` (recorded lesson).

## Key Decisions

| Decision            | Choice                                                               | Why                                         |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------- |
| Storage             | table `nausea_days`, PK `(user_id, day_date)`; row = nausea that day | simplest, idempotent, unambiguous           |
| Policies            | select, insert, delete own; no update                                | nothing to update; smaller surface          |
| Which day           | server-side Warsaw "today" only                                      | never a client date; no past/future marking |
| Pre-select          | saved day ticks the box on return                                    | roadmap recommends yes                      |
| `?nausea=1`         | no longer read                                                       | one source of truth                         |
| Toggle              | POST `/api/nausea`, redirect to dashboard                            | mirrors existing routes; no new JS          |
| Unapplied migration | lookup failure = not saved                                           | dashboard never breaks                      |

## Phases

| #   | Phase                | Result                                    |
| --- | -------------------- | ----------------------------------------- |
| 1   | Table + pgTAP        | owner-only, cascade and uniqueness proved |
| 2   | Service, copy, route | save/clear today                          |
| 3   | Dashboard + smoke    | checkbox persists end to end              |

Prerequisites: S-36 migration `20261012140000` (merged). Effort: small–medium.

## Not doing

Clinical changes, history list, past days, S-39/S-40.
