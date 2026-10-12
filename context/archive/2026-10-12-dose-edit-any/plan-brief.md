# Dose Edit Any — Plan Brief

> Full plan: `context/changes/dose-edit-any/plan.md`

## What & Why

Roadmap S-30 (MS-02, FR-003, FR-004): let the user correct the drug or date of any dose in the history, not only the latest. The cycle day, next-dose-due and meal plan must follow whichever dose is the latest after the correction, so the PRD guardrail on correcting dose entries holds for older doses too.

## Starting Point

The update route refuses any dose that is not the latest (`src/pages/api/doses/update.ts`). RLS (`doses_update_own`), the duplicate trigger and the shared zod schema already apply to any dose. The history list (`DoseHistory.astro`, S-29) is read-only; the shared `DoseLogForm` already supports edit mode (S-28).

## Desired End State

Every history row has "Popraw tę dawkę" opening a prefilled form. Saving any own dose works; another user's dose, a future date and a duplicate drug+date are refused as today. The dose card follows the latest dose in both directions (older moved forward, latest moved back).

## Key Decisions Made

| Decision               | Choice                                                                                         | Source                 |
| ---------------------- | ---------------------------------------------------------------------------------------------- | ---------------------- |
| Route guard            | Drop latest-only check; route `user_id` filter + RLS decide ownership; 0 rows → `dose_invalid` | Plan (roadmap outcome) |
| Form per row vs shared | One `<details>` per row with the shared `DoseLogForm`                                          | Plan (roadmap Unknown) |
| Dose-card toggle       | Keep unchanged                                                                                 | Plan                   |
| Accessible names       | Composed from existing strings (toggle + drug + date); no new wording                          | Plan                   |
| Same-date tie          | Keep `dose_date desc, created_at desc`                                                         | S-28                   |
| Database               | No change                                                                                      | Roadmap Foundations    |

## Scope

- In: route guard removal, pgTAP + unit proof of the older-dose direction, per-row edit UI.
- Out: per-row delete (S-31), new copy, migrations, ordering/cap changes, production migration apply.

## Architecture / Approach

Delete one check in the route; extend existing tests; render the existing form inside a `<details>` per history row, with per-row `idPrefix` for unique ids. Server-rendered, no JS beyond the existing busy-state script.

## Phases at a Glance

| Phase             | Delivers                                                        | Key files                                                     |
| ----------------- | --------------------------------------------------------------- | ------------------------------------------------------------- |
| 1. Route + proofs | Any own dose editable; older-dose ordering and duplicate proven | `update.ts`, `dose_duplicate_guard.test.sql`, `cycle.test.ts` |
| 2. Per-row UI     | Edit toggle and prefilled form on each history row              | `DoseHistory.astro`, `dashboard.astro`                        |

Prerequisites: S-29 done; local Supabase with `doses_update_own` applied. Estimated effort: small (≈ half a day).

## Open Risks & Assumptions

- S-31 edits the same two UI files; serialize the slices.
- Production lacks `doses_update_own` until a human applies it; edits fail safely with `dose_invalid` there.
- Up to 52 forms in the page HTML; acceptable at the history cap.

## Success Criteria (Summary)

- `npm test`, `npm run lint`, `npx astro check`, `npm run build`, `npm run test:db` green.
- Preview curl: older-dose edit succeeds, latest switches both ways, future/duplicate/foreign-id refused with data unchanged.
- Browser check of the row toggle left to a human (NEEDS HUMAN CHECK).
