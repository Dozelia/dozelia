# Dose Duplicate Guard — Plan Brief

> Full plan: `context/changes/dose-duplicate-guard/plan.md`

## What & Why

Roadmap S-27: a user who saves a second dose with the same drug and the same date is stopped with a clear Polish message instead of a silent double entry (PRD MS-02, FR-003, Guardrail). The rule lives in the database so a double-click or retry cannot bypass it, and S-28 (dose edit) will reuse it.

## Starting Point

`public.doses` has no uniqueness rule; `POST /api/doses` maps every insert error to `save_failed`. Production may already hold duplicate rows, and nobody has decided how to handle them.

## Desired End State

A same-user, same-drug, same-date write fails with SQLSTATE 23505, also under concurrent submits; the dashboard shows "Dawka tego leku z tą datą jest już zapisana." Two different drugs on the same day still save. Existing duplicates are untouched and the migration applies over them.

## Key Decisions Made

| Decision            | Choice                                                                     | Why (1 sentence)                                                                                                                      |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Mechanism           | BEFORE INSERT/UPDATE trigger + advisory lock + non-unique index            | A unique index fails to build over existing duplicates; the trigger checks only new writes and the lock closes the double-click race. |
| Existing duplicates | Left untouched; read-only aggregate count + FOLLOW-UP                      | No owner or decision exists for "keep one vs ask the user", and health data must not be deleted.                                      |
| Update coverage     | Trigger also fires on UPDATE OF user_id, drug, dose_date                   | S-28 reuses the rule; no update policy exists yet, so nothing changes for users today.                                                |
| Function security   | SECURITY INVOKER, empty search_path                                        | Under RLS a forged user_id gets 42501, never a 23505 that leaks another account's dose.                                               |
| Message             | New code `dose_duplicate`, mapped from 23505 by pinned `doseSaveErrorCode` | One catalogue, same pattern as `authErrorCode`.                                                                                       |

## Scope

**In scope:** migration (index, function, trigger); pgTAP test with canary; catalogue entry + helper + unit tests; route mapping.

**Out of scope:** deleting/flagging existing duplicates; applying to production; dose edit (S-28); client-side duplicate checks.

## Architecture / Approach

Form → `POST /api/doses` → insert → trigger locks `(user_id, drug, dose_date)` and checks for another own row → 23505 → `doseSaveErrorCode` → `/dashboard?error=dose_duplicate` → `errorMessage`.

## Phases at a Glance

| Phase            | What it delivers                                           | Key risk                                           |
| ---------------- | ---------------------------------------------------------- | -------------------------------------------------- |
| 1. Database rule | Migration + pgTAP proof incl. legacy duplicates and canary | Shared local Supabase stack with the main checkout |
| 2. Route message | Polish message via catalogue, unit-tested mapping          | Wording needs a native-speaker check               |

**Prerequisites:** local Supabase running (`npx supabase start`).
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- Production duplicates' handling is undecided (FOLLOW-UP); the guard works regardless.
- Production migration is a human step.

## Success Criteria (Summary)

- A repeated dose for the same drug and date is refused with the Polish message; one row remains.
- A different drug on the same day saves.
- Database tests (new + existing) pass, and the migration leaves existing duplicates unchanged.
