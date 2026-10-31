# End a share link early — Plan Brief

> Full plan: `context/changes/summary-share-revoke/plan.md`
> Decisions: `context/changes/summary-share-revoke/decisions.md`

## What & Why

Roadmap S-45 (MS-04): a signed-in user can see their active summary share links and end one before it expires. S-44 shipped time-limited links that could only end by expiry or account deletion; this slice adds the user's control to stop sharing at any time, with the ended link dead on the very next request.

## Starting Point

`summary_shares` stores only the token hash, lifetime and timestamps, with `select own` / `insert own` RLS and no update or delete policy. The public `shared_summary(token)` function returns the owner's summary for an unexpired token; the shared page sends `no-store`. The consent copy says a link cannot be ended early.

## Desired End State

The share card on `/summary` lists up to 20 active links (created, lifetime, expiry — never a URL or hash), each with "Zakończ link" and a confirm step. An ended link returns the same 404 as an unknown or expired one; the user's other links keep working. Another account cannot see or end the link. The copy says links can be ended early.

## Key Decisions Made

| Decision         | Choice                                                                                            | Why (1 sentence)                                                                                         | Source |
| ---------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------ |
| How a link ends  | `revoked_at` column, owner-only update policy, `update` granted on `revoked_at` only              | The user can end a link but cannot touch expiry, hash, lifetime or owner; the row is kept until deletion | Brief  |
| Revocation time  | DB trigger stamps `now()`, refuses any later change                                               | No client-chosen, back-dated or undone revocation; mirrors the S-44 expiry trigger                       | Plan   |
| Public lookup    | `shared_summary` redefined with `revoked_at is null`, body otherwise unchanged                    | Ended = expired = unknown: one 404, no oracle; effective on the next request                             | Brief  |
| "Active"         | Not ended and not expired                                                                         | The brief asks for active links only                                                                     | Plan   |
| What a row shows | Created time, lifetime, expiry (Warsaw)                                                           | Only the hash is stored, so no URL can be shown                                                          | Brief  |
| Where            | In the existing share card on `/summary`, `<details>` confirm + `POST /api/summary/shares/revoke` | Reuses the dose/weight delete pattern; no new page                                                       | Plan   |
| List size        | 20 newest, with a truncation note                                                                 | Bounded query; creation is not capped                                                                    | Plan   |
| 0 rows on revoke | One neutral `share_not_active` error                                                              | Other account's id, already ended and unknown look the same                                              | Plan   |
| Copy             | Explanation and consent now say the link can be ended earlier; flagged for human read             | S-44 said it could not; wording describes the feature only                                               | Brief  |
| Delete policy    | None                                                                                              | Smallest scope; ending is an update                                                                      | Plan   |

## Scope

**In scope:** migration (column, trigger, update policy, column grant, `shared_summary` redefinition); pgTAP revoke suite + isolation update + cascade green; list query/view, revoke schema, copy; revoke route; list on `/summary`; SQL ↔ TS repo pins; smoke.

**Out of scope:** delete policy or row cleanup, editing/extending links, showing URLs again, naming links, "end all", access logs, listing expired/ended links, creation rate limit, `TRUNCATE` hardening, production push/deploy, PRD edit.

## Architecture / Approach

`/summary` reads the user's active links through RLS (explicit columns, no hash). "Zakończ link" posts the share id to the API route, which updates `revoked_at` for the user's own active row; the trigger stamps the time and the column grant forbids any other column. The doctor's next request to `/shared/<token>` calls `shared_summary`, which now ignores revoked rows, so the page answers the existing no-store 404.

## Phases at a Glance

| Phase             | What it delivers                                                | Key risk                                                                                     |
| ----------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| 1. Database       | Revocation in the DB, proved by pgTAP with canaries             | Existing S-44 "update → 0 rows" assertions now raise `42501`; update canary needs no `WHERE` |
| 2. Logic and copy | List query/view, revoke schema, corrected copy, SQL ↔ TS pins   | Repo test must pin the new migration, which is now the live function                         |
| 3. Route and list | End action and active-link list on `/summary`, curl-verified    | Leaking a URL or hash into the page; another account's id                                    |
| 4. Smoke          | Create two → end one → 404 / other 200 → account deletion → 404 | Picking the right share id from the page                                                     |

**Prerequisites:** S-44 merged (done); local Supabase via Docker for `test:db`, preview checks and smoke.
**Estimated effort:** ~1–2 sessions across 4 phases.

## Open Risks & Assumptions

- The changed explanation and consent copy need a native-speaker and legal read; production release stays gated by Open Roadmap Question 8 (privacy notice, DPIA, legal review).
- The list hides expired links by the Worker clock; enforcement on the public path is still the database's `now()`.
- Supabase default `TRUNCATE` grants (not subject to RLS) are recorded as a FOLLOW-UP, not fixed here.

## Success Criteria (Summary)

- The user sees their active links (no URL) and can end any one; that link stops working on the next request while others keep working.
- Another account cannot list or end the link; the user cannot change a link's expiry or hash (pgTAP).
- Deletion cascade, SQL ↔ TS pins, lint, unit tests, type check, build and smoke all pass.
