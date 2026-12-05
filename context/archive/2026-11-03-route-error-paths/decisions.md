# Decisions — route-error-paths

## Scope (coordinator, 2026-11-03)

- Delivered: Phase 1 (seam + dose-save proof), Phase 3 (route fixes, test-first), Phase 6 (§6.6 recipe, statuses).
- Deferred (follow-up), reason "minimal delivery for the course lessons": Phase 2 (remaining forced-failure route
  tests), Phase 4 (zod limits, date floor, `DoseFieldsSchema` tests), Phase 5 (CSV formula neutralisation), and the
  `page-load-error-states` change (dashboard / weight / profile load failures). Nothing is decided for them beyond the
  plan's recorded defaults; they stay open in test-plan R6/R8.
- Observability audit `context/audits/observability/2026-11-03_dose-log.md`: D1 fixed (dose delete 0 rows) and D2 fixed
  (middleware `getUser` log) in Phase 3 (bd917f3). D3–D6 stay open.

## NEEDS HUMAN CHECK

- 6.3 — Reviewer reads `context/foundation/test-plan.md` §6.6 only and adds a forced-failure test for one untested
  route (e.g. `POST /api/weights` insert). Pass if no other file had to be consulted. Who: the change reviewer.
