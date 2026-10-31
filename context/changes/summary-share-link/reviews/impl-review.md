<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Time-limited share link for the summary

- **Plan**: context/changes/summary-share-link/plan.md
- **Scope**: Full plan (Phases 1–4 of 4)
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-10-16
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Evidence: every changed file (21 outside `context/`) is in the plan; `npm run lint`, `npm test` (362), `npx astro check` (0 errors) re-run clean at review time; pgTAP (161), build and smoke passed at the end of implementation (decisions.md). Rows 3.5 and 3.6 are unticked and listed under NEEDS HUMAN CHECK — nothing was ticked without evidence.

## Findings

### F1 — Expired share rows are never deleted

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: supabase/migrations/20261015120000_create_summary_shares.sql
- **Detail**: Expired rows stay until the account is deleted (no delete policy, no cleanup job). They hold only a hash and dates, so the exposure is nil; the table grows by one row per created link.
- **Fix**: Handle with S-45 (listing/revoking) or a later cleanup; no change now.
- **Decision**: SKIPPED — outside S-44 scope ("What We're NOT Doing"); revisit with S-45.

### F2 — Link creation is not rate-limited or capped

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/summary/share.astro
- **Detail**: A signed-in user can create unlimited links. Owner-only and authenticated, so the risk is storage only. Already recorded as a FOLLOW-UP in decisions.md.
- **Fix**: Add a per-account cap or limiter together with S-45.
- **Decision**: ACCEPTED — consciously out of scope; recorded as FOLLOW-UP.

### F3 — Labels "Link działa do" and "Link ważny do" differ

- **Severity**: 👁 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/errors.ts (SHARE_COPY.expiryLabel, SHARED_SUMMARY_COPY.expiryLabel)
- **Detail**: Owner and doctor pages word the expiry label differently.
- **Fix**: Harmonize during the native-speaker read (row 3.6).
- **Decision**: SKIPPED — copy is pending a human read anyway; recorded as FOLLOW-UP in decisions.md.

---

<!-- IMPL-REVIEW-REPORT -->

# Implementation Review — Round 2 (independent Opus re-review)

- **Plan**: context/changes/summary-share-link/plan.md
- **Scope**: Full plan (Phases 1–4 of 4)
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-10-31
- **Diff base**: `milestone/trends-and-sharing-link...HEAD` (09fdc11), read independently of Round 1
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## What was checked and held

- **Leakage**: `shared_summary` returns only `expires_at`, `doses{id,drug,dose_date}`, `weights{id,entry_date,weight_kg}`, `nausea_days{day_date}`, `nausea_since{day_date}`; no user id, email, profile or share id. Lookup is scoped by the single `user_id` from the matched share row, and `token_hash` is unique. `SummarySections.astro` renders no ids, links or edit actions. Layout renders no user data.
- **search_path / grants**: both new functions have `set search_path = ''`; every relation and `extensions.digest` are schema-qualified (built-ins resolve via the implicit `pg_catalog`). `shared_summary` is `security definer`, revoked from `public, anon, authenticated`, then granted to `anon, authenticated` only. The trigger function is revoked from all three and has no grant.
- **Middleware bypass**: `^/shared/[A-Za-z0-9_-]+/?$` on `context.url.pathname` only; `/sharedx/…`, `/shared/a/b`, `/summary/share` and percent-encoded paths do not match. Non-matching `/shared/…` paths still go through the normal middleware and land on the same page (headers set, 404).
- **Token handling / hashing parity**: 32 random bytes → 43-char base64url; TS `crypto.subtle` SHA-256 of UTF-8 vs `encode(extensions.digest(convert_to(p_token,'UTF8'),'sha256'),'hex')`; both pin the `"abc"` vector. Raw token appears only in the `/summary/share` 200 response (no-store, no-referrer, noindex meta) and the public URL.
- **Caching headers**: set at the top of `/shared/[token].astro` before every branch (200/404/429/503) — except an exception path (F1).
- **Deletion cascade**: `on delete cascade` to `auth.users`; covered by the catalog-driven cascade suite, smoke (404 after deletion) and the CI empty-table loop.
- **Expiry**: trigger overwrites `created_at`/`expires_at`; 14-day table CHECK as backstop; both proved by canaries.

## Findings

### F1 — Rate limiter exception escapes as a 500 without the privacy headers

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/summary-share.ts:94-101
- **Detail**: `checkShareRateLimit` fails closed only when the binding is missing. If `limiter.limit()` rejects (binding error, runtime hiccup), the exception propagates out of the page frontmatter and Astro returns its generic 500 — the `X-Robots-Tag`, `Cache-Control: no-store` and `Referrer-Policy` set on `Astro.response` are not on that response, contradicting "headers on every response of a `/shared/<token>` path".
- **Fix**: Catch a rejected `limit()` call inside `checkShareRateLimit` and return `"unavailable"` (503 with headers, logged by the page), plus a unit test.
- **Decision**: FIXED — `checkShareRateLimit` catches a rejected `limit()` and returns `"unavailable"` (503 with the three headers); unit test added; page log message generalised.

### F2 — Consent copy implies a snapshot; the link shows live data

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/errors.ts:131-137 (`SHARE_COPY.explanation`, `SHARE_COPY.consent`)
- **Detail**: `shared_summary` reads the owner's tables at view time, so doses, weights and nausea days logged after the link was created are visible to anyone with the link until it expires. The explanation and consent say "to podsumowanie" / "tego podsumowania", which reads as a frozen copy — the user consents to less than is actually shared. The explanation also says the link cannot be ended earlier, but deleting the account does end it (proved by smoke); stating that is accurate and does not imply a revocation control that does not exist.
- **Fix**: State in the explanation and the consent that entries added after creation are also visible, and that the link stops working at expiry or when the account is deleted; add the new wording to NEEDS HUMAN CHECK 3.6.
- **Decision**: FIXED — `SHARE_COPY.explanation` and `SHARE_COPY.consent` now say later entries are visible and that the link stops at expiry or account deletion; added to NEEDS HUMAN CHECK 3.6.

### F3 — No pgTAP guard pins search_path and security definer on the new functions

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: supabase/tests/database/summary_share_link.test.sql:83-84
- **Detail**: The suite proves the body is schema-qualified (non-null result) and the grants, but nothing fails if a later `create or replace` drops `set search_path = ''` from the security-definer `shared_summary` (the classic search-path hijack precondition) or from the trigger function. Per the lesson "Prove each pgTAP guard fails when only its own rule is weakened", the rule should have its own assertion.
- **Fix**: Assert via `pg_proc` that `shared_summary` is `prosecdef` with `proconfig = {search_path=""}`, and that `summary_shares_set_expiry` is not security definer and has the same `proconfig`.
- **Decision**: FIXED — four `pg_proc` assertions (`prosecdef`, `proconfig`) for both functions, plan 29 → 33; a rolled-back `alter function … reset search_path` turned them red; `npm run test:db` 165/165 PASS.

### F4 — Token-bearing surfaces outside the Worker's controls

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: wrangler.jsonc (observability), migration:144-145
- **Detail**: The raw token sits in the URL path, so Cloudflare request logs hold it while observability is enabled; and `/rest/v1/rpc/shared_summary` can be called directly, bypassing the Worker's rate limit and returning row UUIDs of doses/weights (not account identifiers, not rendered). Both are already recorded and accepted in `decisions.md` (256-bit token; fragment-based link deferred to the DPIA work).
- **Fix**: None now — keep the existing FOLLOW-UPs on the Open Roadmap Question 8 gate.
- **Decision**: ACCEPTED — already recorded as FOLLOW-UPs in `decisions.md`; no change.

### F5 — Manual rows 3.5 and 3.6 still pending; DB suites not re-run in this review

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: plan.md Progress 3.5, 3.6
- **Detail**: 3.5/3.6 are correctly unticked and listed under NEEDS HUMAN CHECK. In this review `npm run lint`, `npm test` (362), `npx astro check` (0 errors) and `npm run build` passed; `npm run test:db` and smoke depend on local Docker (see triage notes for the re-run result).
- **Fix**: None — human checks remain the gate before production.
- **Decision**: ACCEPTED — no change. After triage: lint, `npm test` (363), `npx astro check` (0 errors), `npm run build`, `npm run test:db` (165) pass. Smoke not re-run (the fixes touch copy, a unit-tested helper and pgTAP only); `supabase db reset` not run (blocked as destructive), suites ran on the existing local DB.

## Triage summary (Round 2)

Rule applied: fix every CRITICAL; fix a WARNING when its impact is LOW or MEDIUM, or take the Recommended fix for HIGH.

| Outcome  | Findings   |
| -------- | ---------- |
| Fixed    | F1, F2, F3 |
| Accepted | F4, F5     |
