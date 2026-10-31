# Time-limited share link for the summary — Plan Brief

> Full plan: `context/changes/summary-share-link/plan.md`
> Decisions: `context/changes/summary-share-link/decisions.md`

## What & Why

Roadmap S-44 (MS-04): a user can create a time-limited, read-only link to their doctor summary that a doctor opens without an account. It is the only slice that opens health data outside sign-in, so the roadmap's 2026-10-14 planning decisions are binding: explicit consent first, 1/7/14-day lifetime (default 7), facts only with the "does not replace a doctor" notice and no name/email/account id, ≥128-bit token stored only as a hash, and a rate-limited public route with `noindex`, `no-store` and no-referrer.

## Starting Point

`/summary` reads three capped, owner-only lists (doses + nausea-after-dose counts, weights, nausea days) through the user's session. Every data table is owner-only via RLS, `anon` sees nothing, and middleware resolves a session on every request. No table, function or route serves data without a session.

## Desired End State

A "Udostępnij lekarzowi" card on `/summary` (lifetime + required consent) creates a link shown once on `/summary/share`. `/shared/<token>` renders the same three sections, the notice, the generation date and the expiry for anyone with the link — until it expires on the server or the account is deleted, after which it is an indistinguishable 404. More than 30 requests/minute per IP get 429.

## Key Decisions Made

| Decision                                            | Choice                                                                                                                       | Why (1 sentence)                                                                                            | Source  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------- |
| Lifetime, consent, content, token strength, headers | As the roadmap's 2026-10-14 decisions                                                                                        | Binding scope                                                                                               | Roadmap |
| Public read path                                    | `security definer` function `shared_summary(p_token)` granted to `anon`; no service-role key                                 | The database, not page code, bounds what a token can read: one owner, four capped lists, no account columns | Plan    |
| Hashing                                             | TS hashes at creation (SHA-256 hex); the function hashes the raw token itself                                                | A leaked hash column cannot be replayed; both sides pinned to one test vector                               | Plan    |
| Token                                               | 32 random bytes, base64url (43 chars)                                                                                        | 256 bits > 128 required; format checked before the DB                                                       | Plan    |
| Expiry                                              | `before insert` trigger sets `created_at`/`expires_at`; CHECK on (1,7,14) and ≤14 days; `expires_at > now()` in the function | The client never chooses an expiry; no Worker clock trusted                                                 | Plan    |
| Unknown / expired / malformed                       | Same 404 page                                                                                                                | No oracle on token existence                                                                                | Plan    |
| Rate limiting                                       | Workers Rate Limiting binding, 30/60 s per `CF-Connecting-IP`, before any DB call; missing binding → 503                     | In-repo config, fails closed                                                                                | Plan    |
| Middleware                                          | Exact-regex bypass for `/shared/<token>` only, skips `getUser()`                                                             | No session touched; nothing else changes                                                                    | Plan    |
| Showing the link                                    | POST-only protected page `/summary/share` renders it once                                                                    | Raw token never in a redirect URL; only the hash is stored                                                  | Plan    |
| RLS on new table                                    | select own + insert own; no update/delete                                                                                    | Revoke/list is S-45                                                                                         | Plan    |
| Markup                                              | Extract `SummarySections.astro`, used by both pages                                                                          | One copy; `/summary` text proved unchanged                                                                  | Plan    |

## Scope

**In scope:** migration (table, trigger, RLS, function), pgTAP (new file + isolation + cascade with canaries), share service + copy catalogue, middleware bypass, anon client, layout meta, create card + page, public page, rate-limit binding, smoke + CI check.

**Out of scope:** listing/revoking links (S-45), PDF, creation rate limit, consent-record table, privacy notice/DPIA/legal text, PRD edit, production migration/deploy.

## Architecture / Approach

Owner: `/summary` form → `/summary/share` (session) → insert `{user_id, sha256(token), lifetime_days}` → trigger stamps expiry → link shown once. Doctor: `/shared/<token>` → middleware bypass → rate limit → format check → cookie-less anon client `rpc("shared_summary", {p_token})` → function hashes, matches one unexpired row, returns that owner's capped lists → shared sections + notice.

## Phases at a Glance

| Phase             | What it delivers                                                      | Key risk                                                          |
| ----------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1. Database       | Table, trigger, RLS, `shared_summary`, pgTAP incl. canaries           | Default `EXECUTE` grants to anon on new functions must be revoked |
| 2. Logic + copy   | Token/hash/path/parse/rate-limit helpers, Polish strings, SQL↔TS pins | Hash parity between Web Crypto and pgcrypto                       |
| 3. Routes + pages | Bypass, create card/page, public page, binding                        | Headers on every early return; `cloudflare:workers` typing        |
| 4. Smoke + CI     | End-to-end create → anonymous read → deletion → 404                   | Smoke needs a cookie-less request mode                            |

**Prerequisites:** local Supabase (Docker) running; no other open migration in the wave.
**Estimated effort:** ~2–3 sessions across 4 phases.

## Open Risks & Assumptions

- Polish consent/notice wording unread by a native speaker or lawyer (NEEDS HUMAN CHECK); privacy notice, DPIA and legal review gate production (Open Roadmap Question 8).
- The token sits in the URL path and so in Cloudflare request logs (FOLLOW-UP).
- Whether local workerd preview enforces the rate-limit binding is unverified; if not, the 429 check stays unticked and is verified after deploy.

## Success Criteria (Summary)

- A doctor opens the link without an account and sees only the summary facts and the notice.
- The link stops working at expiry and when the account is deleted, proved by pgTAP and smoke.
- pgTAP proves the new table is owner-only and the public function cannot be widened or tricked into ignoring expiry.
