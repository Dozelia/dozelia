# Account and Data Deletion Implementation Plan

## Overview

Let a signed-in user permanently delete their account — the underlying `auth.users` row plus all associated app data (`profiles`, `doses`) — from a "Danger zone" section on `/profile`, gated by a type-to-confirm control. This is the roadmap's S-05, pulled forward ahead of S-04 (tapering plan, still blocked on an open dosing-rule question) per user decision on 2026-09-28.

## Current State Analysis

- `SUPABASE_KEY` (used by `src/lib/supabase.ts`'s `createClient()`) is the **anon key** — confirmed via `.github/workflows/ci.yml`'s smoke job, which maps `ANON_KEY` (from `supabase status -o env`) to `SUPABASE_KEY`. It's paired with `@supabase/ssr`'s cookie-based session client — the right tool for reading/writing a user's own rows under RLS, but it cannot delete an `auth.users` row (Supabase's Admin API requires the service-role key, which isn't wired anywhere in this repo yet).
- Both tables that hold user data already cascade from `auth.users`: `supabase/migrations/20260924225536_create_profiles_table.sql:2` (`profiles.id ... references auth.users (id) on delete cascade`) and `supabase/migrations/20260928202417_create_doses_and_meals.sql:3` (`doses.user_id ... references auth.users (id) on delete cascade`). A single Admin-API delete of the `auth.users` row purges both automatically — no manual per-table deletes needed, and no orphan risk for either existing table.
- No admin/service-role client exists anywhere in `src/lib/` today — only the anon SSR client (`src/lib/supabase.ts`).
- `astro.config.mjs:21-26` declares `SUPABASE_URL`/`SUPABASE_KEY` as `context: "server", access: "secret", optional: true` — the pattern the new `SUPABASE_SERVICE_ROLE_KEY` entry follows.
- `.github/workflows/ci.yml`'s `smoke` job already extracts `ANON_KEY` from `supabase status -o env`; that same command also prints a `SERVICE_ROLE_KEY` line, so extending the existing `grep -E` pattern is a one-line change, not new plumbing.
- `src/components/Banner.astro` already provides an `info`/`warning`/`error` banner component — reusable for the one-time post-deletion message on `/`.
- `src/pages/api/auth/signout.ts` shows the existing sign-out pattern (`supabase.auth.signOut()` then `context.redirect("/")`) to build the post-delete flow on top of.
- **Access constraint discovered during planning**: this agent's file-access permissions block reading or editing `.env.example` and `.dev.vars` (both flagged as dotenv-pattern files). Phase 1 therefore includes one manual, human-only step: adding `SUPABASE_SERVICE_ROLE_KEY=` to `.env.example` and the real key to the local `.dev.vars`.

### Key Discoveries:

- `src/pages/api/profile.ts:7-17` — the validate → mutate → redirect shape every new API route in this repo follows; the new delete route follows it too, just with an admin-client call in place of a `.update()`.
- PRD's Access Control table names a separate Admin role ("review/disable account") that has no FR yet (roadmap's Open Roadmap Question #3) — explicitly out of scope here; this slice is self-service deletion only.

## Desired End State

A signed-in user scrolls to a "Danger zone" section on `/profile`, types `DELETE` into a confirmation field (the delete button stays disabled until the text matches exactly), and submits. Their `auth.users` row, `profiles` row, and all `doses` rows are permanently removed, their session is cleared, and they land on `/` with a one-time "Your account has been deleted" banner. They can no longer sign in with the old credentials. Verified by manual click-through plus direct database/auth inspection (no automated test runner exists in this repo, consistent with S-01/S-02/S-03).

## What We're NOT Doing

- No re-authentication (password re-entry) immediately before deletion — the existing session plus the type-to-confirm control is the agreed trust boundary, matching how the rest of the app treats an active session.
- No retry-with-backoff on a failed Admin API call — deletion is one atomic call with no partial-failure state to reconcile; a failure just shows an error and the user can click again.
- No Admin-role "review/disable account" capability — that's a separate, currently-FR-less capability tracked as the roadmap's Open Roadmap Question #3, not part of this self-service slice.
- No data export/download-before-delete step — not required by the PRD's right-to-erasure NFR as written.
- No soft-delete, grace period, or undo window — the NFR asks for permanent deletion, not a reversible one.
- No purge logic for tapering-plan data (S-04) — S-04 has no schema yet since it's still blocked; the roadmap and this change's notes both flag this as a required follow-up once S-04 ships, not silently assumed-covered here.
- No changes to `smoke.mjs` — it stays the existing auth-only black-box script, matching every prior slice's precedent.

## Implementation Approach

Three phases: first the new secret and its admin client (plus the CI/deploy wiring the user asked to include now), then the API route that uses it, then the UI that drives it — isolating the one irreversible, cross-cutting piece (the secret) from the request-shape work, then from the click-through-verifiable UI.

## Critical Implementation Details

**Ordering & error tolerance in the delete route**: call `admin.auth.admin.deleteUser(user.id)` first. Only after that succeeds, call the session client's `supabase.auth.signOut()` — but don't treat its result as fatal. The user's `auth.users` row is already gone at that point, so `signOut()` may itself error (there's nothing left server-side to invalidate); ignore that specific error and redirect to `/?deleted=1` regardless, since the deleted user's session token can no longer authenticate anything either way. If `deleteUser` itself fails, stop there and redirect to `/profile?error=...` — do not call `signOut()` in that path, since the account still exists and the user is still legitimately signed in.

## Phase 1: Service-role secret, admin client, and CI/deploy wiring

### Overview

Add the new `SUPABASE_SERVICE_ROLE_KEY` secret to the env schema, a server-only admin client that uses it, and extend CI's smoke job so the secret is available there too. Document the new secret and its production wiring step in `CLAUDE.md`.

### Changes Required:

#### 1. Env schema

**File**: `astro.config.mjs`

**Intent**: Declare the new secret the same way `SUPABASE_URL`/`SUPABASE_KEY` are declared, so it's typed and available via `astro:env/server`.

**Contract**: Add `SUPABASE_SERVICE_ROLE_KEY: envField.string({ context: "server", access: "secret", optional: true }),` to the `env.schema` object.

#### 2. Admin client factory

**File**: `src/lib/supabase-admin.ts`

**Intent**: Provide a server-only Supabase client authenticated with the service-role key, scoped to admin operations (starting with account deletion), mirroring `src/lib/supabase.ts`'s "return `null` when unconfigured" pattern.

**Contract**: `createAdminClient()` returns `null` if `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are unset; otherwise returns `createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })` from `@supabase/supabase-js` (not `@supabase/ssr` — this client holds no user session/cookies of its own, it authenticates as the service role for every call). The `autoRefreshToken`/`persistSession: false` pair is required here — without it, the admin client would try to manage its own auth session state server-side, which it should never do.

#### 3. CI smoke job

**File**: `.github/workflows/ci.yml`

**Intent**: Make the new secret available in the same local-Supabase CI environment that already provides `SUPABASE_URL`/`SUPABASE_KEY`, so the deletion route is exercisable (manually, later) in that environment too.

**Contract**: In the `smoke` job, extend the existing `grep -E '^(API_URL|ANON_KEY)='` to `grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)='`, and extend the `printf` step to also write `SUPABASE_SERVICE_ROLE_KEY=%s\n` from `$SERVICE_ROLE_KEY` into both `.env` and `.dev.vars`.

#### 4. Documentation

**File**: `CLAUDE.md`

**Intent**: Record the new secret and its production deployment step, following the file's existing `## Environment` section conventions.

**Contract**: Add `SUPABASE_SERVICE_ROLE_KEY` to the list of env vars in `## Environment`, with a one-line note that it's required only for account deletion and must be set in production via `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY`.

#### 5. Manual: local secret files (human only)

**Intent**: Make the new secret available locally for manual testing in Phase 2/3.

**Contract**: Add a `SUPABASE_SERVICE_ROLE_KEY=` line to `.env.example` (placeholder value), and add the real local value (from `npx supabase status -o env`) to your `.dev.vars`. This step is not implementable by the agent — `.env.example`/`.dev.vars` are blocked by this session's file-access permissions.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- `.env.example` has a `SUPABASE_SERVICE_ROLE_KEY=` line and local `.dev.vars` has the real value (human-completed per item 5 above)
- `npm run dev` starts without an env-schema error after the change

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Delete-account API route

### Overview

Add `POST /api/account/delete`: validate the confirmation text, delete the `auth.users` row via the admin client (cascading to `profiles`/`doses`), sign out the session, and redirect.

### Changes Required:

#### 1. Delete-account route

**File**: `src/pages/api/account/delete.ts`

**Intent**: Require the signed-in user to have typed the exact confirmation text, then permanently delete their account via the Admin API, following this repo's existing validate → mutate → redirect route shape.

**Contract**: `export const prerender = false;` and `export const POST: APIRoute`. Validate `{ confirm: z.literal("DELETE") }` from `formData()`; on failure, redirect to `/profile?error=...`. Require `context.locals.user`, redirecting to `/profile?error=...` if absent. Require both the session client (`createClient`) and the admin client (`createAdminClient`) to be configured, redirecting to `/profile?error=...` ("Account deletion is not configured") if either is `null`. Call `admin.auth.admin.deleteUser(user.id)`; on error, redirect to `/profile?error=<message>`. On success, call `supabase.auth.signOut()` (per "Critical Implementation Details" above, ignore its result) and redirect to `/?deleted=1`.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Sign in as a disposable test account, then from devtools console run `fetch('/api/account/delete', {method:'POST', body:new URLSearchParams({confirm:'not-delete'})})` — confirm redirect to `/profile?error=...` and the account still exists
- Run the same `fetch` with `confirm:'DELETE'` — confirm redirect to `/?deleted=1`
- Via Supabase Studio or `psql`, confirm the test account's row is gone from `auth.users`, and its `profiles`/`doses` rows are gone too (cascade)
- Attempt to sign in again with the deleted account's credentials — confirm it fails

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Danger-zone UI and post-delete banner

### Overview

Add the type-to-confirm delete form to `/profile`, and a one-time "account deleted" banner on `/`.

### Changes Required:

#### 1. Delete-account form

**File**: `src/components/profile/DeleteAccountForm.tsx`

**Intent**: A native-form React island matching `ProfileForm`'s conventions, gating the actual submit on the user typing the exact confirmation text.

**Contract**: `interface Props { error?: string | null }`. Local `useState<string>` bound to a text input (`name="confirm"`, no default value); the submit button's `disabled` prop is `value !== "DELETE"`. Form: `<form method="POST" action="/api/account/delete">`. Styled with the app's existing red/danger accent (matching `dashboard.astro`'s "Remove this dose" button: `border-red-500/30 bg-red-900/20 text-red-300`).

#### 2. Danger-zone section on profile page

**File**: `src/pages/profile.astro`

**Intent**: Render the new form in a visually-separated "Danger zone" section below the existing `ProfileForm`, passing through any `?error=` query param.

**Contract**: Add a `<DeleteAccountForm error={error} client:load />` block after `ProfileForm`, inside its own bordered section (e.g. `border-red-500/20`) with a "Danger zone" heading, so it reads as clearly distinct from the profile-update form above it.

#### 3. Post-deletion banner

**File**: `src/pages/index.astro`

**Intent**: Show a one-time confirmation banner after a successful account deletion.

**Contract**: Read `Astro.url.searchParams.get("deleted") === "1"`; when true, render `<Banner variant="info">Your account has been deleted.</Banner>` above `<Welcome />`.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- `/profile` shows the "Danger zone" section below the existing form, visually distinct (red accent)
- The delete button stays disabled until the confirmation input reads exactly `DELETE`
- Submitting with a disposable test account signs it out, redirects to `/`, and shows the "Your account has been deleted" banner
- Refreshing `/` afterward no longer shows the banner (query-param-driven, not persisted — matches the existing success/error banner precedent)
- Attempting to submit with an incorrect confirmation value (bypassing the disabled button via devtools, or via the Phase 2 `fetch` test) still redirects to `/profile?error=...` and leaves the account intact

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None — this repo has no test runner beyond ESLint/`astro check`, matching S-01/S-02/S-03 precedent.

### Integration Tests:

- `npm run smoke` remains the existing black-box, auth-only script and is not extended here — unaffected by this change.

### Manual Testing Steps:

1. Complete Phase 1's manual secret-file step, then `npm run dev` to confirm no env-schema error.
2. Use the browser-console `fetch` calls from Phase 2 against a disposable test account to exercise `/api/account/delete` directly (wrong confirm text, correct confirm text, post-delete sign-in attempt).
3. Click through `/profile`'s Danger zone with a fresh disposable test account: confirm the button stays disabled until `DELETE` is typed, submit, and confirm the `/?deleted=1` banner appears.
4. Via Supabase Studio/`psql`, confirm `auth.users`/`profiles`/`doses` rows are all gone for the deleted account.

## Performance Considerations

None — a single Admin API call plus a sign-out, same low-frequency, low-volume shape as every other write in this app.

## Migration Notes

No schema changes in this slice — it relies entirely on the `on delete cascade` foreign keys F-01 and S-03 already put in place. When S-04 (tapering plan) eventually ships its own table, that table's foreign key to `auth.users` must also use `on delete cascade` (or this deletion route must be revisited) so this feature keeps purging a complete inventory — tracked as a required follow-up in `context/changes/account-and-data-deletion/change.md`, not assumed-covered by this plan.

## References

- PRD: `context/foundation/prd.md` (NFR — right to erasure)
- Roadmap: `context/foundation/roadmap.md` (S-05)
- Foundation this slice builds on: `context/archive/2026-09-24-profile-domain-foundation/plan.md` (`profiles` cascade FK), `context/archive/2026-09-28-first-dose-to-mealplan/plan.md` (`doses` cascade FK)
- Existing API route pattern to mirror: `src/pages/api/profile.ts`, `src/pages/api/auth/signout.ts`
- Existing env-schema pattern to mirror: `astro.config.mjs:21-26`
- Existing banner component to reuse: `src/components/Banner.astro`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Service-role secret, admin client, and CI/deploy wiring

#### Automated

- [x] 1.1 `npx astro check` passes — f43465c
- [x] 1.2 `npm run lint` passes — f43465c

#### Manual

- [x] 1.3 `.env.example`/`.dev.vars` have `SUPABASE_SERVICE_ROLE_KEY` set (human-completed) — f43465c
- [x] 1.4 `npm run dev` starts without an env-schema error — f43465c

### Phase 2: Delete-account API route

#### Automated

- [x] 2.1 `npx astro check` passes — 569e44c
- [x] 2.2 `npm run lint` passes — 569e44c

#### Manual

- [x] 2.3 Wrong confirmation text redirects to `/profile?error=...`, account intact — 569e44c
- [x] 2.4 Correct confirmation (`DELETE`) redirects to `/?deleted=1` — 569e44c
- [x] 2.5 `auth.users`/`profiles`/`doses` rows are all gone for the deleted account — 569e44c
- [x] 2.6 Sign-in with the deleted account's credentials fails — 569e44c

### Phase 3: Danger-zone UI and post-delete banner

#### Automated

- [x] 3.1 `npx astro check` passes — 569e44c
- [x] 3.2 `npm run lint` passes — 569e44c

#### Manual

- [x] 3.3 Danger zone renders below the profile form, visually distinct — 569e44c
- [x] 3.4 Delete button stays disabled until input exactly matches `DELETE` — 569e44c
- [x] 3.5 Successful deletion signs out, redirects to `/`, shows the deletion banner — 569e44c
- [x] 3.6 Refreshing `/` afterward no longer shows the banner — 569e44c
- [x] 3.7 Incorrect confirmation still redirects to `/profile?error=...` with account intact — 569e44c
