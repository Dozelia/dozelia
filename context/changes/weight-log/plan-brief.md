# Weight log with a trend — Plan Brief

> Full plan: `context/changes/weight-log/plan.md`

## What & Why

A user can log their weight on a date and see their history, newest first, with the change in kg since the previous entry. This is the first slice that links the journal to an outcome the user cares about (roadmap S-36, PRD MS-01, FR-009). Weight so far is one profile field with no history.

## Starting Point

`profiles.weight` holds one number. Doses already provide the full pattern: owner-only RLS table, form-POST routes with zod and catalogue error codes, a history list with edit and delete, and pgTAP isolation and cascade proofs.

## Desired End State

A protected `/weight` page with a date + kg form and a newest-first list. Each row shows the weight and either the change since the previous entry or "pierwszy wpis", and has edit and delete. The new table is proven owner-only and removed with the account by tests that fail the build otherwise.

## Key Decisions Made

| Decision              | Choice                                            | Why (1 sentence)                                                       |
| --------------------- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| Profile weight vs log | Both stay; log does not write the profile         | Smallest scope; S-37 settles the source of truth                       |
| Same-date entries     | One per user per date (unique constraint)         | Makes "previous entry" unambiguous; new table has no legacy duplicates |
| "Previous entry"      | Next-older date; oldest row shows no change       | Only deterministic reading, no tiebreak by id                          |
| Location              | New `/weight` page + one dashboard link           | S-37/S-39 edit the dashboard; avoids conflicts                         |
| Limits                | Same 30–300 kg, one decimal as profile            | No new clinical or validation rules invented                           |
| Correction path       | Edit and delete per entry                         | Roadmap risk; mirrors doses                                            |
| Trend wording         | Neutral numbers only, no advice or colour meaning | No medical content invented                                            |
| History size          | Newest 90 (+1 row read for the last change)       | Mirrors the dose history cap                                           |

## Scope

**In scope:** table + RLS + proofs, weight service and tests, copy, three routes, `/weight` page, dashboard link, smoke steps.

**Out of scope:** protein target changes (S-37), charts, goals, nausea (S-38/39), doctor summary (S-40), applying the migration to production.

## Architecture / Approach

Bottom up, mirroring doses file for file: migration and pgTAP, then `weights.ts` + copy + routes, then components and page. The change is computed server-side from the ordered list in integer tenths.

## Phases at a Glance

| Phase             | What it delivers                            | Key risk                                                |
| ----------------- | ------------------------------------------- | ------------------------------------------------------- |
| 1. Table + proofs | Migration, isolation, cascade, unique tests | Vacuous assertions (lesson); cascade test needs seeding |
| 2. Logic + API    | Service, copy, create/update/delete routes  | SQL/TS range drift; error codes not in catalogue        |
| 3. Page           | `/weight`, link, smoke                      | Colour and copy scans; browser-only look                |

**Prerequisites:** local Supabase (Docker) for pgTAP and smoke.
**Estimated effort:** ~3 sessions across 3 phases.

## Open Risks & Assumptions

- Migration reaches production only by a human step; the page shows an error until then.
- Browser-only visual checks stay under NEEDS HUMAN CHECK.

## Success Criteria (Summary)

- A user logs weights and sees newest first with the signed change; a same-date duplicate is refused; edit and delete work.
- `npm test`, `npm run test:db`, lint, type check, build and smoke pass.
