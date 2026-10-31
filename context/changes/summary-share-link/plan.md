# Time-limited share link for the summary Implementation Plan

## Overview

Roadmap slice S-44 (MS-04): a signed-in user can create a time-limited, read-only link to their doctor summary that a doctor opens without an account. The binding scope is the roadmap's "Planning decisions (2026-10-14)": user-initiated after an explicit consent step; lifetime 1, 7 (default) or 14 days, never longer; the shared page shows facts only (no name, email or account identifier) plus the "does not replace a doctor" notice; the token has at least 128 bits of randomness and is stored only as a hash; the public route sends `noindex`, `Cache-Control: no-store` and a no-referrer policy and is rate-limited. The link must expire on the server, expose only the summary content, and be removed with the account.

## Current State Analysis

- `/summary` (`src/pages/summary.astro`) reads three capped, newest-first lists through the user's SSR client — `doseHistoryQuery` (52+1, `src/lib/services/doses.ts:33-40`), `weightHistoryQuery` (90+1, `src/lib/services/weights.ts:37-43`), `nauseaListQuery` (90+1, `src/lib/services/nausea.ts:64-70`) — plus `loadNauseaCounts` (`nausea.ts:83-103`), which reads nausea days since the oldest shown dose and gives up (null) at 1000 rows. It renders `MEAL_PLAN_DISCLAIMER` (pinned by `src/lib/summary.repo.test.ts`).
- All data tables are owner-only through RLS; `anon` has no policies (`supabase/tests/database/rls_isolation.test.sql`). No route is readable without an account except the auth pages.
- `src/middleware.ts:4-25` calls `supabase.auth.getUser()` on every request and redirects any path that `startsWith` one of `PROTECTED_ROUTES` (includes `/summary`, so `/summary/share` is protected automatically; `/shared/...` is not).
- `src/lib/supabase-admin.ts` creates a service-role client (used only by account deletion). It is deliberately **not** used here.
- `pgcrypto` is installed in schema `extensions` in local Supabase; `encode(extensions.digest(convert_to('abc','UTF8'),'sha256'),'hex')` = `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad` (checked 2026-10-15).
- Copy catalogue: `src/lib/errors.ts` (`ERROR_MESSAGES`, `SUMMARY_COPY`, `errorMessage()`), English-word gate `src/lib/copy-scan.repo.test.ts`, colour-token gate `src/lib/color-scan.repo.test.ts`; `src/lib/errors.test.ts` pins the whole `ERROR_MESSAGES` object.
- `src/layouts/Layout.astro` has no way to add `robots`/`referrer` meta tags.
- Cloudflare: `wrangler.jsonc` has no bindings besides `ASSETS`; `@astrojs/cloudflare` 14 / Astro 7 exposes bindings through `import { env } from "cloudflare:workers"`; wrangler 4 supports the `ratelimits` binding.
- pgTAP: `rls_isolation.test.sql` (plan 59) and `account_deletion_cascade.test.sql` (plan 23, catalog-driven: a new user table without seeding fails its precondition). CI `smoke` job runs `npm run test:db`, then smoke against `npm run preview`, then checks `auth.users`, `public.profiles`, `public.doses` are empty.
- Smoke (`scripts/smoke.mjs`) has a cookie jar; `request()` always sends cookies and returns `{status, location, body}`; steps support `bodyIncludes`, `bodyExcludes`, `check`.

## Desired End State

On `/summary` a card "Udostępnij lekarzowi" lets the user pick 1, 7 or 14 days (7 preselected), tick a required consent checkbox and create a link. The response page `/summary/share` shows `https://<host>/shared/<43-char token>` once, with its expiry date and time (Warsaw). Opening that URL in a private window (no account) shows the summary's three sections, the generation date, the expiry and the "does not replace a doctor" notice — and no name, email or account id. After expiry, for a mistyped token, or after the owner deletes the account, the same URL returns 404 with a neutral Polish message. More than 30 requests a minute from one IP to `/shared/<token>` paths get 429. Every response of a `/shared/<token>` path (200, 404, 429, 503) carries `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`. pgTAP proves owner-only isolation of the new table, its deletion cascade, that the public function returns only one owner's summary lists for one valid unexpired token, and that the client cannot choose the expiry.

### How the public route reads without a session

`/shared/[token]` uses a cookie-less anon Supabase client and calls one RPC: `public.shared_summary(p_token text) returns jsonb`, `security definer`, `stable`, `set search_path = ''`, `EXECUTE` granted only to `anon` and `authenticated`. Inside, it computes `encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')`, selects the single `summary_shares` row with that `token_hash` **and** `expires_at > now()`, and — only if found — returns the owner's summary lists with the same columns, order and caps as `/summary`. It returns `null` otherwise. It accepts no other parameter (no user id, no limits), so the caller cannot widen what it reads; it returns no `user_id`, email, profile or share id. The service-role key is not used on this path, so a bug in the page cannot reach any other table or account. Because the function hashes the raw token, a leaked `token_hash` column cannot be replayed against it. The function is also reachable directly through Supabase's REST `/rpc/shared_summary`, which bypasses the Worker's rate limit; accepted, because a 256-bit token cannot be guessed (recorded in `decisions.md`).

### Key Discoveries:

- `PROTECTED_ROUTES` uses `startsWith` (`src/middleware.ts:4,18`): the public path must not start with any protected prefix — `/shared/` does not (and `/summary/share` is protected by `/summary`).
- `loadNauseaCounts` uses the oldest of the **shown** (sliced to 52) doses and returns null at `NAUSEA_QUERY_MAX_ROWS` (1000) (`nausea.ts:83-103`); the function's `nausea_since` list mirrors that so the TS counting (`nauseaDaysAfterDose`) is reused unchanged.
- Dose order is `dose_date desc, created_at desc` (`doses.ts:36-38`); weight order `entry_date desc` (`weights.ts:40-41`); nausea `day_date desc` (`nausea.ts:67-69`). The function must match.
- Supabase grants `EXECUTE` on new `public` functions to `anon`/`authenticated` by default privileges: the migration must `revoke all … from public, anon, authenticated` before granting, and do the same for the trigger function (no grant).
- Postgres applies `SELECT` policies to `INSERT … RETURNING`, so `select own` is needed for `.insert(...).select("expires_at")`.
- `errors.test.ts` pins `ERROR_MESSAGES` as a whole: new codes must be added there too.

## What We're NOT Doing

- No listing or revoking of links (S-45), no delete/update policy on `summary_shares`.
- No PDF (parked), no CSV link or print-only changes on the shared page, no change to `/summary`'s sections, caps or wording (proved by a text diff).
- No service-role client on the public path; no new env secret.
- No rate limit or cap on link creation (FOLLOW-UP in `decisions.md`).
- No consent-record column or audit table; no privacy notice / DPIA / legal text (gate production, Open Roadmap Question 8).
- No PRD edit (Open Roadmap Question 16).
- No production migration push or `wrangler deploy` (human step).

## Implementation Approach

Database first, proved in isolation by pgTAP: table + expiry trigger + owner-only RLS + the public function, with canaries per the lessons. Then pure TS (token, hash, lifetimes, path matcher, RPC-result parsing, rate-limit decision) and the Polish copy, unit-tested. Then wiring: middleware bypass, anon client, layout meta, shared section component, `/summary` card, `/summary/share` (create), `/shared/[token]` (read), rate-limit binding. Finally smoke covers create → anonymous read → tampered token → account deletion kills the link, and CI's "database is empty" check includes the new table.

## Critical Implementation Details

- **Order on the public route**: rate limit → token format check → RPC. Rate limiting first means probing any `/shared/*` path costs quota; the format check keeps malformed tokens away from the database. Unknown, malformed and expired all render the same 404 page.
- **Headers on every response of a `/shared/<token>` path** (the paths `isPublicSharePath` matches; 200, 404, 429, 503; other `/shared/...` paths fall through to Astro's own 404 and are out of scope): set them before any early return, plus `<meta name="robots" content="noindex, nofollow">` and `<meta name="referrer" content="no-referrer">`. `/summary/share` (which shows the raw token) also sends `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.
- **Expiry is never client-chosen**: the API sends only `user_id`, `token_hash`, `lifetime_days`; the trigger overwrites `created_at`/`expires_at` even if a client sends them. Display uses the `expires_at` returned by the insert, not a Worker-computed date.
- **Hash parity**: TS hash = lowercase hex SHA-256 of the UTF-8 token string; both the TS unit test and pgTAP pin the `"abc"` vector above, and pgTAP stores a row hashed by the DB and reads it back through the function with the raw token.
- **Refreshing `/summary/share`** re-POSTs and creates a second link (browser asks first). Accepted: each link is independent, and S-45 adds revocation.

## Phase 1: Database — table, expiry trigger, RLS and the public function

### Overview

New `summary_shares` table and `shared_summary` function, proved by pgTAP (new file + the two existing suites).

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261015120000_create_summary_shares.sql`

**Intent**: Store one row per share link (hash only), bound to its owner and deleted with the account; enforce the lifetime and expiry in the database; expose exactly one read path for anonymous viewers.

**Contract**:

- `create extension if not exists pgcrypto with schema extensions;`
- Table `public.summary_shares`: `id uuid pk default gen_random_uuid()`, `user_id uuid not null references auth.users (id) on delete cascade`, `token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$')`, `lifetime_days smallint not null check (lifetime_days in (1, 7, 14))`, `created_at timestamptz not null default now()`, `expires_at timestamptz not null`, table check `expires_at <= created_at + interval '14 days'`; index on `user_id`.
- Trigger function `public.summary_shares_set_expiry()` (`before insert`, for each row): `new.created_at := now(); new.expires_at := now() + make_interval(days => new.lifetime_days);`. `revoke all` on it from `public, anon, authenticated`.
- RLS enabled; policies `summary_shares_select_own` (select, authenticated, `auth.uid() = user_id`) and `summary_shares_insert_own` (insert, authenticated, with check `auth.uid() = user_id`). No update/delete policy (S-45).
- Function `public.shared_summary(p_token text) returns jsonb`, `language sql` or `plpgsql`, `stable security definer set search_path = ''`. Returns `null` unless exactly one row matches `token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex') and expires_at > now()`. Otherwise returns `jsonb` with exactly these top-level keys: `expires_at`; `doses` (array of `{id, drug, dose_date}`, `order by dose_date desc, created_at desc limit 53`); `weights` (`{id, entry_date, weight_kg}`, `order by entry_date desc limit 91`); `nausea_days` (`{day_date}`, `order by day_date desc limit 91`); `nausea_since` (`{day_date}` with `day_date >=` the oldest of the first 52 doses, `order by day_date limit 1000`; empty array when there are no doses). Empty lists are `[]`, never `null`. Every table reference inside the body is schema-qualified (`public.doses`, `public.weight_entries`, `public.nausea_days`, `public.summary_shares`) because `search_path` is empty; pgTAP's non-null result for a valid token proves it. A comment names the TS constants the caps mirror (`DOSE_HISTORY_LIMIT`, `WEIGHT_HISTORY_LIMIT`, `NAUSEA_SUMMARY_LIMIT`, `NAUSEA_QUERY_MAX_ROWS`).
- `revoke all on function public.shared_summary(text) from public, anon, authenticated; grant execute on function public.shared_summary(text) to anon, authenticated;`

#### 2. pgTAP — public function and expiry

**File**: `supabase/tests/database/summary_share_link.test.sql` (new)

**Intent**: Prove the function exposes only one owner's summary lists for one valid unexpired token, and that expiry is server-side.

**Contract**: one rolled-back transaction, two accounts A and B with a dose, weight entry and nausea day each; A's share inserted as superuser with `token_hash = encode(extensions.digest('share-a-token', 'sha256'),'hex')` (DB-hashed), and a second A share later set expired by a superuser `update` of `expires_at` to the past. Assertions (as `anon`, `request.jwt.claims` empty):

- `shared_summary('share-a-token')` is not null; its doses/weights/nausea arrays contain A's rows only (B's ids absent);
- the top-level key set equals exactly `{expires_at, doses, weights, nausea_days, nausea_since}`, and the element key sets equal exactly `{id, drug, dose_date}` / `{id, entry_date, weight_kg}` / `{day_date}` (no `user_id`, email or share id);
- unknown token → null; expired token → null; the stored `token_hash` passed as the token → null (hash is not a credential); null/empty token → null;
- anon `select` on `summary_shares` returns 0 rows; anon cannot execute `summary_shares_set_expiry`; `has_function_privilege('anon', 'public.shared_summary(text)', 'execute')` is true;
- hash parity: `encode(extensions.digest(convert_to('abc','UTF8'),'sha256'),'hex')` equals the `ba7816bf…15ad` vector used by the TS test;
- trigger: as A (authenticated) insert with `lifetime_days = 7, expires_at = '2099-01-01', created_at = '2000-01-01'` → stored `expires_at = created_at + 7 days` and `created_at` within the transaction's `now()`; `lifetime_days = 30` → `23514`; ordering: two A doses on different dates come back newest first.
- Canaries (lessons: weaken only the rule): (a) `create or replace` the function without `expires_at > now()` → expired token returns non-null; (b) drop the trigger → a client-supplied far-future `expires_at` is rejected by the 14-day table check (`23514`), then drop that check too → stored as sent; restore nothing (rollback).

#### 3. pgTAP — RLS isolation

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Add `summary_shares` to the two-account isolation proof.

**Contract**: seed one share each for A and B; as B: select A's share → 0, insert a share as A → `42501`, update/delete of A's share → 0 rows; unfiltered select returns only B's row; A's share unchanged afterwards; A sees exactly own share; anon sees no shares; canaries: open select policy makes A's share visible to B; open insert policy (select left owner-only) lets B insert as A. Update `plan(n)`.

#### 4. pgTAP — deletion cascade

**File**: `supabase/tests/database/account_deletion_cascade.test.sql`

**Intent**: Seed `summary_shares` for both accounts so the catalog sweep covers it, and assert it is gone for A and kept for B.

**Contract**: `set_has` list gains `('public.summary_shares')`; seed rows; add "B share survives A deletion" and "A shares are gone"; update `plan(n)`.

### Success Criteria:

#### Automated Verification:

- Migration applies on a clean local database: `npx supabase db reset`
- All pgTAP suites pass, including the new file: `npm run test:db`
- Lint and unit tests still pass: `npm run lint && npm test`

#### Manual Verification:

- Each new canary was seen red before and green after (recorded once in `decisions.md`), per the lesson "Prove each pgTAP guard fails when only its own rule is weakened"

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: Share logic and Polish copy

### Overview

Pure, unit-tested TypeScript and the copy-catalogue entries; no route yet.

### Changes Required:

#### 1. Share service

**File**: `src/lib/services/summary-share.ts` (new) + `summary-share.test.ts`

**Intent**: One home for the token rules, lifetimes, public path matcher, RPC-result parsing and the rate-limit decision, so pages stay thin and every rule is unit-tested.

**Contract**:

- `SHARE_LIFETIME_DAYS = [1, 7, 14] as const`, `DEFAULT_SHARE_LIFETIME_DAYS = 7` (same set as the SQL CHECK — lessons: change both together).
- `ShareCreateSchema` (zod): `lifetime_days` one of `"1" | "7" | "14"` → number (`share_lifetime_invalid`); `consent` must be `"1"` (`share_consent_required`).
- `generateShareToken(): string` — 32 bytes from `crypto.getRandomValues`, base64url, no padding (43 chars).
- `SHARE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/`; `isValidShareToken(s)`.
- `hashShareToken(token): Promise<string>` — lowercase hex SHA-256 via `crypto.subtle.digest` of the UTF-8 bytes.
- `isPublicSharePath(pathname): boolean` — true only for `^/shared/[A-Za-z0-9_-]+/?$`.
- `shareUrl(origin, token)` → `${origin}/shared/${token}`.
- `parseSharedSummary(json: unknown)` — zod-parses the RPC result into `{ expiresAt, doses: Dose[], weights: WeightEntry[], nauseaDays: {day_date}[], nauseaSince: string[] } | null`; anything malformed → null (logged by the caller).
- `sharedNauseaCounts(doses, nauseaSince, todayIso)` — returns null when there are no doses or `nauseaSince.length >= NAUSEA_QUERY_MAX_ROWS`, else `nauseaDaysAfterDose(...)` (same semantics as `loadNauseaCounts`).
- `SHARE_RATE_LIMIT = { limit: 30, periodSeconds: 60 }` and `checkShareRateLimit(limiter: { limit(o: { key: string }): Promise<{ success: boolean }> } | undefined, ip: string | null): Promise<"ok" | "limited" | "unavailable">` — missing limiter → `"unavailable"`; key is the IP or `"unknown"`.
- `formatShareExpiry(iso)` — `pl-PL`, `timeZone: "Europe/Warsaw"`, date + time.
- Tests: token length/alphabet and uniqueness over a few calls; hash of `"abc"` equals `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`; path matcher accepts `/shared/<token>` and `/shared/<token>/`, rejects `/shared`, `/shared/`, `/shared/a/b`, `/sharedx/a`, `/summary/share`, and a path with a trailing query-looking segment such as `/shared/a%3Fx` (the matcher sees pathnames only); schema accepts 1/7/14 with consent, rejects 30, missing consent, consent `"0"`; parser rejects missing keys / extra-typed values; nausea counts null rules; rate-limit decision for success/fail/missing limiter.

#### 2. Repo test pinning SQL ↔ TS

**File**: `src/lib/summary-share.repo.test.ts` (new)

**Intent**: Fail the build if the migration's lifetime set or caps drift from the TS constants.

**Contract**: read the migration file; assert it contains `lifetime_days in (1, 7, 14)` built from `SHARE_LIFETIME_DAYS`, and `limit ${DOSE_HISTORY_LIMIT + 1}`, `limit ${WEIGHT_HISTORY_LIMIT + 1}`, `limit ${NAUSEA_SUMMARY_LIMIT + 1}`, `limit ${NAUSEA_QUERY_MAX_ROWS}`, `interval '14 days'`.

#### 3. Copy catalogue

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: All new Polish text lives in the catalogue (covered by the copy gate); pages render constants only.

**Contract**:

- `ERROR_MESSAGES` gains `share_consent_required`, `share_lifetime_invalid`, `share_failed` (and `errors.test.ts` pins them).
- `SHARE_COPY` (owner side): card heading, explanation (what the doctor will see, no name/email, expires automatically), lifetime legend and option labels (`1 dzień`, `7 dni`, `14 dni`), consent checkbox text, submit label, created-page heading, link label, expiry label, "shown only once" note, back label.
- `SHARED_SUMMARY_COPY` (doctor side): page heading (no name), expiry label, third-person empty states for doses/weights/nausea, not-found heading + body (same for unknown/expired), rate-limited heading + body, unavailable body.
- The owner-side explanation must state that the link cannot be ended earlier than its expiry (revocation arrives with S-45), so the consent text does not imply a control that does not exist.
- Wording states facts only, adds no medical advice, and reuses `MEAL_PLAN_DISCLAIMER` for the notice. All strings go under NEEDS HUMAN CHECK (native speaker; consent text also legal).

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the new service and repo tests: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 3: Routes, pages and rate limiting

### Overview

Wire the create flow on `/summary`, the protected `/summary/share` page and the public `/shared/[token]` page.

### Changes Required:

#### 1. Middleware bypass

**File**: `src/middleware.ts`

**Intent**: Requests for the one public path skip session resolution entirely (no cookie read or refresh) and are never redirected.

**Contract**: at the top of `onRequest`, `if (isPublicSharePath(context.url.pathname)) { context.locals.user = null; return next(); }`. Nothing else changes.

#### 2. Anon client

**File**: `src/lib/supabase.ts`

**Intent**: A cookie-less client with the anon key for the public RPC, so the read never carries a session.

**Contract**: `createAnonClient()` → `@supabase/supabase-js` client with `SUPABASE_URL`/`SUPABASE_KEY`, `auth: { persistSession: false, autoRefreshToken: false }`; null when unconfigured.

#### 3. Layout meta

**File**: `src/layouts/Layout.astro`

**Intent**: Pages can opt into `noindex`/no-referrer meta tags.

**Contract**: optional prop `privateLink?: boolean` → `<meta name="robots" content="noindex, nofollow" />` and `<meta name="referrer" content="no-referrer" />`.

#### 4. Shared summary sections

**File**: `src/components/SummarySections.astro` (new), `src/pages/summary.astro`

**Intent**: One markup for the three summary cards, used by the owner page and the shared page.

**Contract**: props: `doseView`, `nauseaCounts`, `weightView`, `nauseaView`, `dosesFailed`, `weightsFailed`, `nauseaFailed`, `emptyCopy: { doses, weights, nausea }`. `/summary` passes the existing `SUMMARY_COPY` empty strings; its rendered text stays identical (before/after capture).

#### 5. Create card on `/summary`

**File**: `src/pages/summary.astro`

**Intent**: The consent step and lifetime choice that precede link creation.

**Contract**: a `print:hidden` card with `SHARE_COPY` text, a `<form method="post" action="/summary/share">` with three `lifetime_days` radios (7 checked), a required `consent` checkbox (`value="1"`), and a submit button; error codes shown through the existing `?error=` alert.

#### 6. Create page

**File**: `src/pages/summary/share.astro` (new; protected by the `/summary` prefix)

**Intent**: Create one link and show it once.

**Contract**: GET → redirect `/summary`. POST: no user → `/auth/signin`; Supabase unconfigured → `/summary?error=service_unavailable`; `ShareCreateSchema` failure → `/summary?error=<code>`; generate token, hash, `insert({ user_id, token_hash, lifetime_days }).select("expires_at").single()` via the user's SSR client; insert error → log `{code, message}` and `/summary?error=share_failed`. Success → 200 page with `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `privateLink` layout, the URL in a read-only, selectable field, `formatShareExpiry(expires_at)`, the "shown only once" note and a back link. Origin check is Astro's default for form POSTs.

#### 7. Public page

**File**: `src/pages/shared/[token].astro` (new)

**Intent**: Read-only summary for one valid unexpired token, without a session.

**Contract**: set the three headers first; `checkShareRateLimit(env.SHARE_RATE_LIMITER, request.headers.get("CF-Connecting-IP"))` (`import { env } from "cloudflare:workers"`) → `limited`: 429 + `Retry-After: 60` + rate-limited copy; `unavailable`: 503 + unavailable copy (logged). Invalid format → 404 not-found copy. `createAnonClient()?.rpc("shared_summary", { p_token: token })` → error (logged) → 503; null or unparseable (logged) → 404. Success → `privateLink` layout, heading, generation date (`todayInWarsaw`), expiry, `MEAL_PLAN_DISCLAIMER` notice, `SummarySections` with `SHARED_SUMMARY_COPY` empty states and `sharedNauseaCounts(...)`, print button allowed; no back link, CSV link, name, email or ids in the HTML.

#### 8. Rate-limit binding

**File**: `wrangler.jsonc`, `src/env.d.ts` (or the adapter's env typing)

**Intent**: In-repo Workers Rate Limiting binding used by the public page.

**Contract**: `"ratelimits": [{ "name": "SHARE_RATE_LIMITER", "namespace_id": "1001", "simple": { "limit": 30, "period": 60 } }]` (values equal `SHARE_RATE_LIMIT`); the binding is typed so `npx astro check` passes.

#### 9. Repo tests for the pages

**File**: `src/lib/summary.repo.test.ts`

**Intent**: Pin the notice on the shared page and the no-session read path (lessons: pin disclaimer wording).

**Contract**: `src/pages/shared/[token].astro` contains `{MEAL_PLAN_DISCLAIMER.heading}`, `{MEAL_PLAN_DISCLAIMER.body}`, `rpc("shared_summary"`, `createAnonClient`, `X-Robots-Tag`, `no-store`, `no-referrer`, and does not import `supabase-admin` or `Astro.locals.user`.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests, type check and build pass: `npm run lint && npm test && npx astro check && npm run build`
- `/summary` visible text is unchanged apart from the new card (before/after text capture diff, recorded in `decisions.md`)
- Against `npm run preview` + local Supabase: `curl -i /shared/<valid token>` → 200 with the three headers, A's data, no email; malformed, unknown and (DB-expired) tokens → identical 404 body; anonymous `GET /summary/share` → 302 `/auth/signin`
- Rate limit: 31+ rapid requests to `/shared/<any>` from one client yield 429 with `Retry-After` (recorded in `decisions.md`; if workerd preview does not enforce the binding, record that and leave 3.4 unticked)

#### Manual Verification:

- The consent card, the created-link page and the shared page read correctly in light and dark mode on a phone-width browser
- Native-speaker read of every new Polish string; legal read of the consent text before production

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 4: Smoke and CI coverage

### Overview

Prove the end-to-end flow against the production build in CI.

### Changes Required:

#### 1. Smoke steps

**File**: `scripts/smoke.mjs`

**Intent**: Create a link while the smoke account has a weight entry, read it without cookies, and prove it dies with the account.

**Contract**: `request()` gains `anonymous` (send no cookies, do not store any) and returns `headers`. New steps: after "summary lists the weight entry": POST `/summary/share` without consent → 302 `/summary?error=share_consent_required`; with `lifetime_days=7, consent=1` → 200, body contains `/shared/`, token captured by regex; anonymous GET `/shared/<token>` → 200, includes `82,5`, excludes the smoke email, headers checked; anonymous GET with one character changed → 404. After "account deletion removes the account": anonymous GET `/shared/<token>` → 404.

#### 2. CI empty-database check

**File**: `.github/workflows/ci.yml`

**Intent**: The post-smoke check also proves no share row survives account deletion.

**Contract**: add `public.summary_shares` to the table loop.

### Success Criteria:

#### Automated Verification:

- Smoke passes against `npm run preview` with local Supabase: `BASE_URL=http://localhost:4321 npm run smoke`
- After smoke, `select count(*) from public.summary_shares` is 0 on the local DB
- Full local gate: `npm run lint && npm test && npx astro check && npm run build && npm run test:db`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Testing Strategy

### Unit Tests:

- Token generation, hash vector, path matcher, create schema, RPC parsing, nausea-count rules, rate-limit decision (`summary-share.test.ts`).
- SQL ↔ TS constants (`summary-share.repo.test.ts`); shared-page notice and no-session read (`summary.repo.test.ts`); copy and colour gates cover the new files automatically.

### Integration Tests:

- pgTAP: function scope/shape/expiry/hash parity and trigger (`summary_share_link.test.sql`), isolation (`rls_isolation.test.sql`), cascade (`account_deletion_cascade.test.sql`), each with canaries.
- Smoke: create → anonymous read → tamper → account deletion → 404.

### Manual Testing Steps:

1. Sign in, add a dose and weight, open `/summary`, create a 1-day link without ticking consent (browser blocks; with devtools-removed `required` the server returns the consent error).
2. Create a 7-day link; open it in a private window; check no name/email, notice present, expiry shown.
3. View source of the shared page: `noindex` and `no-referrer` meta present.
4. Native speaker reads all new strings; legal reviewer reads the consent text.

## Performance Considerations

One RPC per shared-page view (four indexed, capped reads inside one function) — no more than `/summary` today. The rate limiter adds one in-colo check.

## Migration Notes

New table and functions only; no existing data changes. Production migration and `wrangler deploy` (which creates the rate-limit binding) are human steps, and production release is gated by Open Roadmap Question 8.

## References

- Roadmap: `context/foundation/roadmap.md` — S-44 (Planning decisions 2026-10-14), Open Roadmap Questions 8 and 16
- Decisions: `context/changes/summary-share-link/decisions.md`
- Summary page and queries: `src/pages/summary.astro`, `src/lib/services/doses.ts:33-40`, `src/lib/services/weights.ts:37-43`, `src/lib/services/nausea.ts:64-103`
- Middleware: `src/middleware.ts:4-25`
- Similar migration / tests: `supabase/migrations/20261012150000_create_nausea_days.sql`, `supabase/tests/database/rls_isolation.test.sql`, `supabase/tests/database/account_deletion_cascade.test.sql`
- Prior slice: `context/archive/2026-10-13-summary-csv-export/plan.md`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database — table, expiry trigger, RLS and the public function

#### Automated

- [x] 1.1 Migration applies on a clean local database: `npx supabase db reset` — a0b8770
- [x] 1.2 All pgTAP suites pass, including the new file: `npm run test:db` — a0b8770
- [x] 1.3 Lint and unit tests still pass: `npm run lint && npm test` — a0b8770

#### Manual

- [x] 1.4 Each new canary was seen red before and green after (recorded once in `decisions.md`) — a0b8770

### Phase 2: Share logic and Polish copy

#### Automated

- [x] 2.1 Unit tests pass, including the new service and repo tests: `npm test` — 017b3d7
- [x] 2.2 Lint passes: `npm run lint` — 017b3d7
- [x] 2.3 Type check passes: `npx astro check` — 017b3d7

### Phase 3: Routes, pages and rate limiting

#### Automated

- [x] 3.1 Lint, unit tests, type check and build pass — bf5a032
- [x] 3.2 `/summary` visible text is unchanged apart from the new card (before/after diff recorded) — bf5a032
- [x] 3.3 Preview + local Supabase: valid token 200 with headers and no email; malformed, unknown and expired tokens identical 404; anonymous `/summary/share` redirects to sign-in — bf5a032
- [x] 3.4 Rate limit: 31+ rapid requests to `/shared/<any>` yield 429 with `Retry-After` — bf5a032

#### Manual

- [ ] 3.5 Consent card, created-link page and shared page read correctly in light and dark mode at phone width
- [ ] 3.6 Native-speaker read of every new Polish string; legal read of the consent text before production

### Phase 4: Smoke and CI coverage

#### Automated

- [x] 4.1 Smoke passes against `npm run preview` with local Supabase — 4795e38
- [x] 4.2 After smoke, `public.summary_shares` is empty on the local DB — 4795e38
- [x] 4.3 Full local gate passes: lint, unit tests, type check, build, `test:db` — 4795e38
