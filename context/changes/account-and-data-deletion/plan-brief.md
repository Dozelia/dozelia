# Account and Data Deletion — Plan Brief

> Full plan: `context/changes/account-and-data-deletion/plan.md`

## What & Why

Let a signed-in user permanently delete their account — the `auth.users` row plus all associated app data — from a "Danger zone" on `/profile`. This is the PRD's right-to-erasure NFR and the roadmap's S-05, pulled forward ahead of S-04 (tapering plan, still blocked on an open dosing-rule question) on 2026-09-28.

## Starting Point

`profiles` and `doses` already cascade-delete from `auth.users` (set up in F-01 and S-03). But actually deleting an `auth.users` row requires Supabase's Admin API, which needs the service-role key — a secret this repo doesn't have wired anywhere yet (only the anon key exists, used by the cookie-session client). No admin client, no destructive-action UI, and no CI/production wiring for a service-role secret exist today.

## Desired End State

A user types `DELETE` into a confirmation field on `/profile` (the delete button stays disabled until it matches exactly), submits, and their account — auth credentials, profile, and dose history — is permanently gone. They're signed out and land on `/` with a one-time "Your account has been deleted" banner; their old credentials no longer work.

## Key Decisions Made

| Decision            | Choice                                                                        | Why (1 sentence)                                                                                                                                 |
| ------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Admin mechanism     | New server-only admin client + `SUPABASE_SERVICE_ROLE_KEY` secret             | Standard Supabase pattern for self-service account deletion; contained to one file/route rather than a SECURITY DEFINER SQL function             |
| Confirmation UX     | Type-to-confirm text input, button disabled until exact match                 | Strong friction against a misclick on an irreversible, health-data-destroying action, no new page needed                                         |
| Re-authentication   | Not required — existing session + type-to-confirm is the trust boundary       | Matches how the rest of the app already treats an active session; ships faster                                                                   |
| Entry point         | "Danger zone" section at the bottom of `/profile`                             | Keeps account management in one place, no new route                                                                                              |
| Post-deletion flow  | Sign out + redirect to `/` with a one-time `?deleted=1` banner                | Matches the existing redirect+query-param banner convention                                                                                      |
| Error handling      | Show error, let the user retry — no retry-with-backoff                        | Deletion is one atomic Admin API call with no partial-failure state to reconcile                                                                 |
| Secret scope        | Fully wired now — env schema, CI smoke job, `CLAUDE.md` deploy note           | A half-wired secret means a feature that only works locally; not much extra work given CI already extracts the service-role key                  |
| Sequencing vs. S-04 | Pulled forward; this pass only purges what exists today (`profiles`, `doses`) | S-04 remains blocked on its own Unknown; a tapering-plan table added later needs its own cascade FK, tracked as a follow-up, not assumed-covered |

## Scope

**In scope:** `SUPABASE_SERVICE_ROLE_KEY` secret + admin client, CI/CLAUDE.md wiring, `POST /api/account/delete`, Danger-zone UI on `/profile`, post-delete banner on `/`.

**Out of scope:** password re-authentication before delete, retry-with-backoff, Admin-role account review/disable (separate unimplemented FR), data export before deletion, soft-delete/undo window, S-04 tapering-data purge (doesn't exist yet), any change to `smoke.mjs`.

## Architecture / Approach

One new secret (`SUPABASE_SERVICE_ROLE_KEY`) powers one new server-only client (`src/lib/supabase-admin.ts`), used by exactly one route (`POST /api/account/delete`). That route calls `admin.auth.admin.deleteUser(user.id)`, which cascades to `profiles`/`doses` via their existing foreign keys — no manual per-table deletes. The route then signs out the (now-orphaned) session and redirects; the UI is a single confirm-gated form plus a reused `Banner.astro` for the post-delete message.

## Phases at a Glance

| Phase                                       | What it delivers                                                           | Key risk                                                                                                            |
| ------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1. Secret + admin client + CI/deploy wiring | New env var, admin client factory, CI extraction, docs                     | One manual step (editing `.env.example`/`.dev.vars`) falls to the human — blocked by this agent's file permissions  |
| 2. Delete-account API route                 | `POST /api/account/delete` (validate → admin delete → sign out → redirect) | Getting the deleteUser-then-signOut ordering and error-tolerance right (see plan's Critical Implementation Details) |
| 3. Danger-zone UI + banner                  | Confirm-gated delete form on `/profile`, one-time banner on `/`            | Visual separation from the profile-update form above it                                                             |

**Prerequisites:** F-01, S-01, S-02, S-03 (all archived/done) — the tables and cascade FKs this relies on.
**Estimated effort:** ~2-3 sessions across 3 phases.

## Open Risks & Assumptions

- This pass only purges `profiles`/`doses` — when S-04 (tapering plan) eventually ships its own table, that table needs its own `on delete cascade` FK (or this route needs revisiting) to keep deletion complete. Tracked explicitly in `change.md`, not silently assumed handled.
- The service-role key is a highly-privileged secret; its blast radius is intentionally contained to one file (`src/lib/supabase-admin.ts`) and one route, but it's still the first secret of this class in the app and deserves care in review.
- No re-authentication before deletion means a hijacked active session could delete the account without knowing the password — an accepted tradeoff per the Key Decisions table, not an oversight.

## Success Criteria (Summary)

- A user can permanently delete their account and all associated data through a clearly-gated, hard-to-misclick UI flow.
- Deleted credentials no longer work; `auth.users`/`profiles`/`doses` rows are all gone.
- A failed deletion attempt (wrong confirmation, or an Admin API error) leaves the account fully intact — no partial state.
