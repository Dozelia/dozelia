# Delete Any Saved Dose — Plan Brief

> Full plan: `context/changes/dose-delete-any/plan.md`

## What & Why

Roadmap slice S-31 (MS-03, FR-003, FR-004): let the user delete any dose in the dashboard's history, not only the latest one, and see the cycle day, next-dose-due and meal plan follow whichever dose is the latest afterwards — or the empty "log your first dose" state when none is left. This closes the PRD guardrail that a wrong entry can be removed without a lasting mismatch between cycle day and meal plan.

## Starting Point

The delete route already removes any dose the signed-in user owns, and RLS is proven for cross-account deletes. But the only delete button sits in the meal-plan card, shows only for the latest dose and only when a weight is set, and a delete reports "Zapisano.". The history list (S-29) now carries a per-row "Popraw tę dawkę" edit disclosure (S-30, merged) but no delete. Cycle day and meal plan are recomputed from the latest dose on every request.

## Desired End State

Every history row has a "Usuń" toggle, next to its existing "Popraw tę dawkę" edit toggle, that reveals a destructive "Usuń dawkę: <lek>, <data>" button. A delete returns to the dashboard with "Usunięto dawkę.", and the cycle card shows the next-newest dose (including overdue, shown as is) or the first-dose form and empty history line when nothing is left. The weight-gated button in the meal-plan card is gone.

## Key Decisions Made

| Decision                         | Choice                                                                                          | Why (1 sentence)                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Confirmation step                | Two-step per row via `<details>` (toggle → confirm button)                                      | Guards older rows against a stray tap, works without JS, reuses the edit-toggle pattern. |
| Where the control lives          | Every history row regardless of weight; plan-card button removed                                | One delete path for every dose; no weight-gated duplicate.                               |
| Placement next to S-30 edit      | Shared wrapping toggle row: edit `<details>` then delete `<details>`, each full-width when open | Toggles sit side by side; the edit form keeps its width and behaviour.                   |
| Post-delete message              | New `dose_deleted` → "Usunięto dawkę."                                                          | "Zapisano." is wrong for a delete; mirrors `dose_updated`.                               |
| Proof that the dashboard follows | Extend `npm run smoke`: log 2, delete latest, check day; delete last, check empty               | End-to-end on the real route, query and page; already runs in CI.                        |
| Delete of an already-gone id     | Keep current success redirect                                                                   | The user's goal (dose gone) holds; no error for a no-op.                                 |
| Overdue after delete             | No new UI; existing cycle card states                                                           | Roadmap risk asks to show it, and the card already does.                                 |

## Scope

**In scope:** per-row two-step delete in `DoseHistory.astro`, beside the S-30 edit toggle; `DOSE_DELETE_COPY`, `dose_deleted` success message and `doseRowLabel` helper with unit tests; removal of the plan-card delete button; delete-route success code; smoke extension.

**Out of scope:** any change to the per-row or cycle-card edit behaviour (S-30, shipped); database/policy/trigger changes; undo or soft delete; new overdue wording; other routes' `success=1`.

## Architecture / Approach

Server path unchanged (`/api/doses/delete` + RLS). Each history row renders its own POST form behind a `<details>` disclosure; after the redirect the dashboard re-runs `latestDoseQuery`, so cycle day, next-dose-due and meal phase follow the remaining latest dose by construction. The smoke test proves both transitions.

## Phases at a Glance

| Phase                                          | What it delivers                                       | Key risk                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| 1. Copy, success code and row label            | Polish wording, `dose_deleted`, `doseRowLabel`, tests  | Wording reads unnaturally (native-speaker check)                                                              |
| 2. Per-row delete, dashboard cleanup and smoke | Delete on every row, one delete path, end-to-end proof | Smoke's expected day off by one if dates use UTC not Warsaw; smoke id capture double-counting S-30 edit forms |

**Prerequisites:** S-29 and S-30 (done, merged); local Supabase for smoke and `test:db`.
**Estimated effort:** ~1 session, 2 small phases.

## Open Risks & Assumptions

- S-30 is merged into this branch; the plan was re-validated against it (2026-10-12). Each history row now has two `dose_id` forms (edit + delete), so tests must target delete forms by action.
- Visual layout of the two side-by-side disclosures at phone width needs a browser check (not curl-verifiable).

## Success Criteria (Summary)

- A user without a weight can delete any listed dose, after a confirm step; every row's edit form still works.
- Deleting the latest dose moves the cycle card to the next-newest dose; deleting the last lands on the first-dose form with no error.
- Tests, lint, type check, build, smoke and database tests are green.
