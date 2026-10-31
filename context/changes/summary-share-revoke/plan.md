# End a share link early Implementation Plan

## Overview

Roadmap slice S-45 (MS-04, builds on S-44): a signed-in user can see their active summary share links and end one before it expires. An ended link stops working on the very next request, exactly like an expired one. Another account can neither list nor end it. Nothing beyond listing and ending a link is added.

## Current State Analysis

- `public.summary_shares` (`supabase/migrations/20261015120000_create_summary_shares.sql`) stores `id, user_id, token_hash, lifetime_days, created_at, expires_at`; a `before insert` trigger sets `created_at`/`expires_at`; RLS has `select own` and `insert own` for `authenticated` only, no update/delete policy. Only the SHA-256 hash of the token is stored, so a link URL can never be shown again.
- `public.shared_summary(p_token)` (same migration, lines 57-140) is `security definer`, `stable`, `search_path = ''`, executable by `anon, authenticated`; it matches `token_hash = digest(p_token) and expires_at > now()` and returns the owner's summary lists, else `null`.
- `/shared/[token].astro` renders an identical 404 for unknown, malformed and expired tokens and sends `Cache-Control: no-store`, `X-Robots-Tag`, `Referrer-Policy: no-referrer` on every response, so nothing caches the page.
- `/summary` (`src/pages/summary.astro`) has the "Udostępnij lekarzowi" card with the create form (consent + lifetime) posting to `/summary/share`; it shows `?error=` codes but not `?success=` codes (unlike `src/pages/weight.astro:29,47-50`).
- Copy: `SHARE_COPY.explanation` says "Linku nie można zakończyć wcześniej. Przestaje działać po upływie wybranego czasu albo po usunięciu konta." and `SHARE_COPY.consent` ends "…do czasu jego wygaśnięcia." (`src/lib/errors.ts:131-145`). `errors.test.ts` pins `ERROR_MESSAGES`.
- pgTAP: `summary_share_link.test.sql` (plan 33), `rls_isolation.test.sql` (plan 71; lines 104 and 159 assert `update … set lifetime_days = 1` affects 0 rows, the S-44 "no update policy" proof), `account_deletion_cascade.test.sql` (plan 25, catalog-driven, already seeds `summary_shares`).
- `src/lib/summary-share.repo.test.ts` pins the lifetime set and caps against the S-44 migration file only.
- Delete pattern to reuse: `<details>` toggle + destructive confirm button (`src/components/DoseHistory.astro:72-89`) posting to an API route that redirects with `?success=`/`?error=` (`src/pages/api/weights/delete.ts`).
- Smoke (`scripts/smoke.mjs:312-383`) creates one link, reads it anonymously, tampers it, and checks it is 404 after account deletion.

## Desired End State

Under the create form in the "Udostępnij lekarzowi" card on `/summary`, a list "Aktywne linki" shows up to 20 of the user's active links (not ended, not expired), newest first. Each row shows when it was created, how long it lasts (`7 dni`) and when it expires (Warsaw time) — never a URL, token or hash. Each row has "Zakończ link" which opens a confirm button; confirming posts to `POST /api/summary/shares/revoke` and returns to `/summary` with "Link został zakończony…". From that moment `/shared/<token>` for that link answers the same 404 as an unknown or expired token, while the user's other links keep working. The explanation and consent copy say the link can be ended earlier. pgTAP proves: revocation is set by the database and cannot be undone or back-dated; `authenticated` can update `revoked_at` only (not `expires_at`, `token_hash`, `lifetime_days`, `created_at`, `user_id`); another account cannot list or revoke the link; `shared_summary` returns null for a revoked link; the deletion cascade still passes.

### Key Discoveries:

- Postgres applies `SELECT` policies to an `UPDATE` whose `WHERE` or `RETURNING` reads columns (`supabase/tests/database/rls_isolation.test.sql` lesson context): an open-update canary with a `WHERE` stays green because `select own` also blocks it. The update canary must use an unfiltered `update … set revoked_at = …` (no `WHERE`, no `RETURNING`) and check the result as superuser.
- Supabase default privileges give `authenticated`/`anon` table-wide `UPDATE` on new public tables; column limits only work after `revoke update on public.summary_shares from anon, authenticated` followed by `grant update (revoked_at) … to authenticated`.
- With the column grant, the existing assertions `update … set lifetime_days = 1` (rls_isolation lines 104 and 159) no longer affect 0 rows — they raise `42501` (column privilege). They must be rewritten, not deleted.
- `create or replace function` keeps existing grants, but the migration repeats the `revoke … / grant execute … to anon, authenticated` pair so the file is self-describing; `summary_share_link.test.sql` already pins `prosecdef` and `proconfig`, which guards the redefinition.

## What We're NOT Doing

- No delete policy and no hard delete of rows; no cleanup of expired or ended rows (FOLLOW-UP).
- No editing of a link (lifetime, expiry), no "extend", no re-showing a URL (impossible: only the hash is stored), no naming/labelling of links, no "end all links" button, no view counts or access log.
- No listing of expired or ended links.
- No rate limit or cap on link creation (FOLLOW-UP from S-44).
- No column-level `SELECT` restriction on `token_hash` (the hash is not a credential, proved by S-44 pgTAP); the list query selects explicit columns instead.
- No change to `/shared/[token].astro` (its 404 copy "przestał być ważny" already fits an ended link; the page already sends `no-store`).
- No change to the S-44 migration file (migrations are immutable); no PRD edit; no production migration push or deploy (human step).
- No `TRUNCATE` privilege hardening (FOLLOW-UP in `decisions.md`).

## Implementation Approach

Database first, proved by pgTAP with canaries per the lessons: a new migration adds `revoked_at`, a revoke trigger, the owner-only update policy with the one-column grant, and redefines `shared_summary` with `revoked_at is null`. Then pure TS (list query, revoke schema, list view) and the copy, pinned by unit and repo tests (SQL ↔ TS caps and lifetimes checked against the new migration too). Then the API route and the list on `/summary`, verified with curl against preview + local Supabase. Finally the smoke proves create → end → 404 while a second link still works and dies with the account.

## Critical Implementation Details

- **Revocation time is the database's**: the route sends some `revoked_at` value (Supabase needs a column to update), but the trigger overwrites it with `now()`; once `revoked_at` is set, any change to it raises (`errcode '55000'`, object not in prerequisite state). Ending a link that is already ended is filtered out by the route (`revoked_at is null`) before the trigger would fire.
- **No oracle**: 0 affected rows (another account's id, already ended, unknown id) gives one error code, `share_not_active`, and the shared page gives one 404 for revoked/expired/unknown.

## Phase 1: Database — revoked_at, update policy, column grant and shared_summary

### Overview

One migration and the pgTAP proof (new revoke suite, updated isolation suite, cascade suite still green).

### Changes Required:

#### 1. Migration

**File**: `supabase/migrations/20261031120000_summary_shares_revoke.sql` (new)

**Intent**: Let the owner end a link, and only that: one nullable column the database stamps, an owner-only update policy, and an update grant on that column alone; the public function treats an ended link like an expired one.

**Contract**:

- `alter table public.summary_shares add column revoked_at timestamptz;` (null = not ended). Partial index not needed (list is per user, `summary_shares_user_id_idx` exists).
- Trigger function `public.summary_shares_set_revoked()` (`plpgsql`, not security definer, `set search_path = ''`), `before update` for each row: if `new.revoked_at is distinct from old.revoked_at` then — if `old.revoked_at is not null` raise `using errcode = '55000'`; else `new.revoked_at := now()`. `revoke all on function … from public, anon, authenticated`.
- `revoke update on public.summary_shares from anon, authenticated; grant update (revoked_at) on public.summary_shares to authenticated;`
- Policy `summary_shares_update_own`: `for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)`. No delete policy.
- `create or replace function public.shared_summary(p_token text)` — identical to the S-44 body except the lookup `where` gains `and s.revoked_at is null`; same `stable security definer set search_path = ''`, same caps (`limit 52`, `53`, `91`, `91`, `1000`), same keys. Repeat the `revoke all … from public, anon, authenticated; grant execute … to anon, authenticated`. Header comment: the caps mirror `DOSE_HISTORY_LIMIT`, `WEIGHT_HISTORY_LIMIT`, `NAUSEA_SUMMARY_LIMIT`, `NAUSEA_QUERY_MAX_ROWS`; this file is now the live definition.

#### 2. pgTAP — revocation

**File**: `supabase/tests/database/summary_share_revoke.test.sql` (new)

**Intent**: Prove an ended link stops working, the database owns the revocation time, and the owner can change nothing else.

**Contract**: one rolled-back transaction; account A with a dose and two shares (`share-a-one`, `share-a-two`, DB-hashed as in `summary_share_link.test.sql`), account B with one share. Assertions:

- as A (authenticated): `update … set revoked_at = '2000-01-01' where id = <one>` affects 1 row; stored `revoked_at` is the transaction's `now()` (not 2000-01-01); a second update setting `revoked_at = null` → `throws_ok '55000'`; setting it to another time → `55000`;
- as A: `update … set expires_at = now() + interval '1 year'`, `set token_hash = repeat('c', 64)`, `set lifetime_days = 14`, `set created_at = now()`, `set user_id = <B>` on own share → each `throws_ok '42501'`;
- as anon: `shared_summary('share-a-one')` is null; `shared_summary('share-a-two')` is not null (only the ended link stops); anon `update … set revoked_at = now()` → `42501`;
- active-list query shape as A (`where revoked_at is null and expires_at > now()`) returns only `share-a-two`;
- pg_proc: `summary_shares_set_revoked` is not `prosecdef` and has `proconfig = {search_path=""}`; anon/authenticated cannot execute it; `has_column_privilege('authenticated', 'public.summary_shares', 'revoked_at', 'UPDATE')` true and false for `expires_at` and `token_hash`;
- canaries (weaken only one rule, rollback restores): (a) `create or replace` `shared_summary` without `revoked_at is null` → `shared_summary('share-a-one')` not null; (b) `grant update (expires_at) … to authenticated` → A's `expires_at` update lives; (c) drop the revoke trigger → A can set a client-chosen `revoked_at` on `share-a-two` and then reset it to null.

#### 3. pgTAP — isolation

**File**: `supabase/tests/database/rls_isolation.test.sql`

**Intent**: Another account cannot list or end A's link; the S-44 "no update policy" assertions follow the new rules.

**Contract**:

- As B: replace line 104 with `update … set revoked_at = now() where id = <A share>` → 0 rows, plus `update … set lifetime_days = 1 where id = <A share>` → `throws_ok '42501'`; keep the delete → 0 rows and select → 0 assertions.
- As superuser after B's attacks: A's share `revoked_at is null` (in addition to `lifetime_days` unchanged).
- Setup gains a second A share (`aaaaaaaa-3334-…`, superuser insert) used only by the A positive control, so the original A share stays active for the canary. Assertions that count A's shares ("A sees exactly own share", "B cannot select A shares") are updated to the two-row seed, still proving owner-only visibility.
- As A: replace line 159 with `update … set revoked_at = now() where id = 'aaaaaaaa-3334-…'` → 1 row (positive control; then as superuser its `revoked_at` is not null), plus `update … set lifetime_days = 1` on own share → `42501`; keep delete → 0 rows (no delete policy) with the comment updated ("no delete policy; ending a link is an update of revoked_at").
- Canary: `create policy … for update to authenticated using (true) with check (true)`; as B run the unfiltered `update public.summary_shares set revoked_at = now()` (no `WHERE`/`RETURNING`, so only the update policy applies — comment says why; the already-ended `3334` share was stamped with the same transaction `now()`, so its value does not change and the trigger does not raise — comment that too); as superuser the original A share now has `revoked_at` set → proves `summary_shares_update_own`'s `using`. Drop the canary policy. Update `plan(n)`.

#### 4. pgTAP — deletion cascade

**File**: `supabase/tests/database/account_deletion_cascade.test.sql`

**Intent**: The new column does not change the cascade; the suite must stay green.

**Contract**: no change required; if seeding fails because of the new column it is fixed by seeding, never by weakening the sweep.

### Success Criteria:

#### Automated Verification:

- Migration applies on a clean local database: `npx supabase db reset`
- All pgTAP suites pass, including the new revoke suite and the unchanged cascade suite: `npm run test:db`
- Lint and unit tests still pass: `npm run lint && npm test`

#### Manual Verification:

- Each new guard was seen red when only its own rule was weakened and green after (canaries a–c in the revoke suite, the update canary in isolation, the `revoked_at is null` clause), recorded once in `decisions.md`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 2: List/revoke logic and Polish copy

### Overview

Pure, tested TypeScript and the catalogue entries; no route or page yet.

### Changes Required:

#### 1. Share service

**File**: `src/lib/services/summary-share.ts`, `summary-share.test.ts`

**Intent**: One home for the active-list query, its view and the revoke input rule.

**Contract**:

- `ACTIVE_SHARE_LIST_LIMIT = 20`.
- `activeSharesQuery(supabase, nowIso)` → `from("summary_shares").select("id, lifetime_days, created_at, expires_at").is("revoked_at", null).gt("expires_at", nowIso).order("created_at", { ascending: false }).limit(ACTIVE_SHARE_LIST_LIMIT + 1)`. `nowIso` is an instant (`new Date().toISOString()`), used only to hide expired rows from the list; the database still enforces expiry on the public path (not a calendar date, so `todayInWarsaw` does not apply).
- `activeSharesView(rows)` → `{ shares: { id, lifetimeLabel, createdAt, expiresAt }[], truncated: boolean }` — first 20 rows, `createdAt`/`expiresAt` through `formatShareExpiry`, `lifetimeLabel` from `SHARE_COPY.lifetimeOptions`; null rows → empty list.
- `ShareRevokeSchema` (zod): `share_id` uuid (`share_invalid`).
- Tests: view caps at 20 and sets `truncated` for 21; labels for 1/7/14; dates formatted in Warsaw time; schema accepts a uuid, rejects missing/garbage.

#### 2. Repo test pinning SQL ↔ TS

**File**: `src/lib/summary-share.repo.test.ts`

**Intent**: The live `shared_summary` definition is now in the S-45 migration; keep its caps and the lifetime set pinned to the TS constants, and pin that the list never reads the hash.

**Contract**: the existing cap assertions also run against `20261031120000_summary_shares_revoke.sql`; that file contains `s.revoked_at is null`, `s.expires_at > now()`, `grant update (revoked_at)`; `summary-share.ts` source does not contain `token_hash` inside `activeSharesQuery` (assert the select string equals `"id, lifetime_days, created_at, expires_at"`).

#### 3. Copy catalogue

**File**: `src/lib/errors.ts`, `src/lib/errors.test.ts`

**Intent**: All new Polish text through the catalogue; the S-44 wording that says a link cannot be ended early is corrected.

**Contract**:

- `SHARE_COPY.explanation`: drop "Linku nie można zakończyć wcześniej."; say the link can be ended earlier on this page, and that it stops working when the chosen time passes, when the user ends it, or when the account is deleted. Keep the rest (what the doctor sees, later entries visible, no name/email).
- `SHARE_COPY.consent`: "…do czasu jego wygaśnięcia albo zakończenia."
- New `SHARE_COPY` keys: `activeHeading` ("Aktywne linki"), `activeEmpty`, `activeTruncated` (20 newest), `activeFailed` (list could not be loaded), `createdLabel`, `lifetimeLabel`, reuse `expiryLabel`, `revokeToggle` ("Zakończ link"), `revokeConfirm` (button text, row label appended), `revokeNote` (ending works immediately and cannot be undone).
- `ERROR_MESSAGES`: `share_invalid`, `share_not_active`, `share_revoke_failed`; `SUCCESS_MESSAGES`: `share_revoked`. Pin them in `errors.test.ts`.
- Facts only, no legal or medical claims. All new and changed strings go under NEEDS HUMAN CHECK (native speaker; explanation + consent also legal).

### Success Criteria:

#### Automated Verification:

- Unit and repo tests pass: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 3: Revoke route and the active-link list on /summary

### Overview

Wire the list and the end action into the existing share card.

### Changes Required:

#### 1. Revoke route

**File**: `src/pages/api/summary/shares/revoke.ts` (new)

**Intent**: End one of the signed-in user's active links.

**Contract**: `POST` only, `prerender = false`; pattern of `src/pages/api/weights/delete.ts`. `ShareRevokeSchema` failure → `/summary?error=share_invalid`; no Supabase → `service_unavailable`; no user → `not_signed_in`; `update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).is("revoked_at", null).select("id")` via the user's SSR client (comment: the trigger stamps the real time); error → log `{code, message}` and `share_revoke_failed`; 0 rows → `share_not_active`; success → `/summary?success=share_revoked`.

#### 2. List on /summary

**File**: `src/pages/summary.astro`

**Intent**: Show the active links and the end action inside the existing share card; show success messages.

**Contract**: load `activeSharesQuery(supabase, new Date().toISOString())` in the existing `Promise.all`; error → `logLookup("shares", …)` and `SHARE_COPY.activeFailed`. Render `successMessage(...)` like `weight.astro:47-50`. Under the create form: `activeHeading`, empty text or a list; each row shows `createdLabel`, `lifetimeLabel`, `expiryLabel` values and a `<details>` with `revokeToggle` summary, `revokeNote` and a destructive confirm button (`revokeConfirm` + created date) in a form posting hidden `share_id` to `/api/summary/shares/revoke`. `print:hidden` like the card. Classes merged with `cn()`, colours from tokens only.

#### 3. Page repo test

**File**: `src/lib/summary.repo.test.ts`

**Intent**: Pin that the owner page never renders a share URL or hash.

**Contract**: `src/pages/summary.astro` contains `activeSharesQuery` and `/api/summary/shares/revoke`, and does not contain `token_hash`, `shareUrl` or `/shared/`.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests, type check and build pass: `npm run lint && npm test && npx astro check && npm run build`
- Against `npm run preview` + local Supabase (curl, recorded in `decisions.md`): two links created for account A appear on `/summary` with created/lifetime/expiry and no `/shared/` or 64-hex string in the HTML; ending link 1 → 302 `/summary?success=share_revoked`; `/shared/<token 1>` → 404 with the same body as an unknown token and `Cache-Control: no-store`; `/shared/<token 2>` → 200; link 1 gone from the list; account B posting link 2's id → 302 `?error=share_not_active` and link 2 still 200; repeat end of link 1 → `share_not_active`; garbage id → `share_invalid`; anonymous POST → no state change

#### Manual Verification:

- The list and the end confirmation read correctly in light and dark mode at phone width (~375 px), with keyboard focus visible
- Native-speaker read of every new and changed string; legal read of the changed explanation and consent before production

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Phase 4: Smoke coverage

### Overview

Prove end-to-end against the production build that ending works immediately and only for the chosen link.

### Changes Required:

#### 1. Smoke steps

**File**: `scripts/smoke.mjs`

**Intent**: Extend the S-44 share steps with a second link and the end action.

**Contract**: after "shared summary refuses a tampered token": create a second link (capture `shareToken2`); GET `/summary` → 200, includes the active-links heading, excludes `shareToken` and `shareToken2`, and yields the first link's `share_id` (the `share_id` of the last row in the list, since the list is newest first and the first link is the older of the two); POST `/api/summary/shares/revoke` with it → 302 `/summary?success=share_revoked`; anonymous GET `/shared/<shareToken>` → 404 with `Cache-Control: no-store`; anonymous GET `/shared/<shareToken2>` → 200. The existing "gone after account deletion" step uses `shareToken2`.

### Success Criteria:

#### Automated Verification:

- Smoke passes against `npm run preview` with local Supabase: `BASE_URL=http://localhost:4321 npm run smoke`
- After smoke, `public.summary_shares` is empty on the local DB
- Full local gate: `npm run lint && npm test && npx astro check && npm run build && npm run test:db`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. Phase blocks use plain bullets — the corresponding `- [ ]` checkboxes for these items live in the `## Progress` section at the bottom of the plan.

---

## Testing Strategy

### Unit Tests:

- List view cap/labels/dates and revoke schema (`summary-share.test.ts`); copy pins (`errors.test.ts`).
- SQL ↔ TS caps, lifetimes and the revoke clauses against the new migration; list query never selects the hash (`summary-share.repo.test.ts`); owner page renders no URL (`summary.repo.test.ts`). Copy and colour gates cover the changed files automatically.

### Integration Tests:

- pgTAP: revoke suite (DB-stamped time, no un-revoke, column limits, revoked → null, other link unaffected, canaries), isolation (B cannot list or end A's link, update canary), cascade (unchanged, green).
- Smoke: create two → end one → 404 for it, 200 for the other → account deletion → 404.

### Manual Testing Steps:

1. Sign in, create two links, open `/summary`: both listed with created time, lifetime and expiry; no URL.
2. End one: confirm step appears; after confirming, the success message shows and the link disappears; open its URL in a private window → "Nie znaleziono podsumowania".
3. Check light/dark at phone width; native speaker and legal reviewer read the changed copy.

## Performance Considerations

One extra indexed, capped query (`user_id` index, ≤ 21 rows) on `/summary`; the public function gains one column comparison.

## Migration Notes

Additive: one nullable column, one trigger, one policy, grant changes and a function redefinition; existing rows stay active (`revoked_at` null). Rollback would, in this order, restore the S-44 `shared_summary` body (it references `revoked_at`, so the column cannot be dropped first), then drop the policy and trigger, then drop the column. Production migration push and deploy are human steps; production release stays gated by Open Roadmap Question 8 (privacy notice, DPIA, legal review).

## References

- Roadmap: `context/foundation/roadmap.md` — S-45, S-44 (Planning decisions 2026-10-14)
- Prior slice: `context/archive/2026-10-15-summary-share-link/plan.md`, `decisions.md`, `reviews/impl-review.md`
- Decisions: `context/changes/summary-share-revoke/decisions.md`
- Migration and function: `supabase/migrations/20261015120000_create_summary_shares.sql`
- pgTAP: `supabase/tests/database/summary_share_link.test.sql`, `rls_isolation.test.sql:45-48,99-124,153-163,300-331`, `account_deletion_cascade.test.sql`
- Service and copy: `src/lib/services/summary-share.ts`, `src/lib/errors.ts:45-54,131-159`, `src/lib/summary-share.repo.test.ts`
- Patterns: `src/pages/api/weights/delete.ts`, `src/components/DoseHistory.astro:72-89`, `src/pages/weight.astro:29,47-50`
- Smoke: `scripts/smoke.mjs:312-383`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Database — revoked_at, update policy, column grant and shared_summary

#### Automated

- [ ] 1.1 Migration applies on a clean local database: `npx supabase db reset`
- [x] 1.2 All pgTAP suites pass, including the new revoke suite and the unchanged cascade suite: `npm run test:db` — 7b0b158
- [x] 1.3 Lint and unit tests still pass: `npm run lint && npm test` — 7b0b158

#### Manual

- [x] 1.4 Each new guard was seen red when only its own rule was weakened and green after, recorded once in `decisions.md` — 7b0b158

### Phase 2: List/revoke logic and Polish copy

#### Automated

- [x] 2.1 Unit and repo tests pass: `npm test` — a5bb51e
- [x] 2.2 Lint passes: `npm run lint` — a5bb51e
- [x] 2.3 Type check passes: `npx astro check` — a5bb51e

### Phase 3: Revoke route and the active-link list on /summary

#### Automated

- [x] 3.1 Lint, unit tests, type check and build pass — 4fd4ec3
- [ ] 3.2 Preview + local Supabase curl checks: list without URL/hash, end → 404 (no-store) for that link only, other account and repeat end → `share_not_active`, garbage id → `share_invalid`, anonymous POST changes nothing

#### Manual

- [ ] 3.3 The list and the end confirmation read correctly in light and dark mode at phone width, with keyboard focus visible
- [ ] 3.4 Native-speaker read of every new and changed string; legal read of the changed explanation and consent before production

### Phase 4: Smoke coverage

#### Automated

- [ ] 4.1 Smoke passes against `npm run preview` with local Supabase
- [ ] 4.2 After smoke, `public.summary_shares` is empty on the local DB
- [x] 4.3 Full local gate passes: lint, unit tests, type check, build, `test:db` — 9a69c79
