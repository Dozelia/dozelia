# Decisions — summary-share-link (S-44)

Auto-answered questions during the unattended run. The roadmap "Planning decisions (2026-10-14)" for S-44 are binding scope and were not re-asked.

## plan (autonomous)

- plan — Complexity assessment / question budget → ⭐ Recommended: HIGH, 11 questions — the only slice that opens data outside sign-in: new table, security-definer function, middleware bypass, rate limiting binding, pgTAP isolation + cascade, two new pages.
- plan — How does the public route read the summary without a session? → A narrowly scoped `security definer` SQL function `public.shared_summary(p_token text)` executable by `anon`, never the service-role key — the function hashes the raw token itself, matches one unexpired row, and returns only the four summary lists of that row's owner with fixed caps and no account columns; a code bug on the public path cannot widen what it reads, whereas a service-role client bypasses RLS on every table. pgTAP can prove the function's output shape as `anon`.
- plan — Where is the token hashed, and where does the public lookup hash it? → Creation hashes in TS (Web Crypto SHA-256, hex) and stores only the hash; the public lookup sends the raw token to `shared_summary`, which hashes with `extensions.digest(..., 'sha256')` — a leaked `token_hash` column cannot be replayed against the function, and both sides are pinned to the same test vector (sha256("abc") = ba7816bf…15ad, checked against the local DB on 2026-10-15).
- plan — Token size and format? → 32 random bytes from `crypto.getRandomValues`, base64url without padding (43 chars, `^[A-Za-z0-9_-]{43}$`) — 256 bits exceeds the required 128; format is checked before any DB call.
- plan — How is expiry enforced server-side? → A `before insert` trigger sets `created_at = now()` and `expires_at = now() + lifetime_days days`, ignoring client values; a CHECK limits `lifetime_days` to (1, 7, 14) and `expires_at <= created_at + 14 days`; `shared_summary` compares `expires_at > now()` in the database — the client never chooses an expiry and no Worker clock is trusted.
- plan — Unknown vs expired token response? → Identical 404 page and copy for unknown, malformed and expired tokens — no oracle on whether a token ever existed.
- plan — Rate limiting on Cloudflare Workers? → Workers Rate Limiting binding `SHARE_RATE_LIMITER` in `wrangler.jsonc` (30 requests / 60 s per `CF-Connecting-IP`), checked before token validation; 429 + `Retry-After: 60` when exceeded; a missing binding fails closed (503) — in-repo config, no dashboard step, works in workerd dev/preview; least risk to user data.
- plan — Middleware bypass shape? → Exact regex `^/shared/[A-Za-z0-9_-]+/?$` in an exported, unit-tested helper; matching requests skip `getUser()` (no cookie read/refresh) and get `locals.user = null` — only that one path, nothing else changes.
- plan — Where does the user create the link and see it? → A "Udostępnij lekarzowi" card on `/summary` posting to a new protected page `/summary/share` (POST-only, Astro origin check), which renders the link once with its server-side expiry; GET redirects to `/summary` — the raw token never appears in a redirect URL or query string of the user's own pages and cannot be shown again (only the hash is stored).
- plan — Consent step? → A required checkbox with Polish consent text on the creation form, validated on the server (`share_consent_required`); no separate consent column — the row's `created_at` is when consent was given; smallest scope matching "an explicit consent step precedes link creation".
- plan — What does the shared page show? → The same three sections as `/summary` (doses with nausea-after-dose counts, weight entries, nausea days, same caps), the "does not replace a doctor" notice from `MEAL_PLAN_DISCLAIMER`, the generation date and the link's expiry; no name, email, account id, back link, CSV link or edit controls. Third-person empty states ("Brak zapisanych dawek.") instead of the owner's "Nie masz…".
- plan — Shared vs duplicated markup? → Extract the three section cards from `summary.astro` into `src/components/SummarySections.astro` used by both pages, with `/summary`'s visible text proved unchanged by a before/after text capture — avoids two copies drifting.
- plan — RLS policies on `summary_shares` in this slice? → `select` own and `insert` own for `authenticated`; no update, no delete (revocation/listing is S-45); `anon` has no policy — smallest scope; `select` own is needed for `insert … select expires_at`.
- plan — Rate-limit link creation or cap active links? → No (out of scope; authenticated, owner-only) — FOLLOW-UP below.
- plan — PDF? → No — roadmap Recommended answer: PDF stays parked.
- plan — Phase breakdown → ⭐ Recommended: Approve phases (4 phases) — database first (proved by pgTAP), then pure TS + copy, then routes/pages, then smoke/CI.

## plan-review (autonomous)

- plan-review — F1 consent copy could imply revocability that S-45 has not built → fix in plan — SHARE_COPY must say the link cannot be ended before expiry; consent stays truthful.
- plan-review — F2 headers/rate-limit promised for every `/shared/*` but only `/shared/<token>` paths are matched → fix in plan — scope wording to matched paths (smallest scope, consistent with the middleware regex).
- plan-review — F3 `search_path = ''` needs schema-qualified table names in `shared_summary` → fix in plan — pgTAP non-null result proves it.
- plan-review — F4 direct Supabase `/rpc/shared_summary` bypasses the Worker rate limit → accept risk (Recommended, safer: no new mechanism) — 256-bit token is unguessable; noted in plan.
- plan-review — F5 garbled path-matcher test case → fix in plan.
- plan-review — Overall verdict REVISE → SOUND after fixes.

FOLLOW-UP: Rate limiting or a cap on link creation per account (`/summary/share` POST) is not in the S-44 decisions; consider with S-45.
FOLLOW-UP: The share URL path (with the raw token) appears in Cloudflare request logs (observability is enabled); a fragment-based link would avoid that but needs client JS. Raise with the privacy notice / DPIA work (Open Roadmap Question 8).
FOLLOW-UP: Privacy notice update, data-protection impact assessment and legal review gate the production release of S-44 (Open Roadmap Question 8) — not a build task.
FOLLOW-UP: PRD has no FR for the share link and its Access Control does not mention token-based reads (Open Roadmap Question 16); the M-11 description is the source of record.

## implement (autonomous)

- implement p1 — Exec mode for the phase → implement in this context — one orchestrated unattended run, no subagent hand-off needed; gates stay here either way.
- implement p1 — Approve commit message → approved as proposed — autonomy contract.
- implement p1 — Canaries red-before/green-after (row 1.4) → verified by me: with the migration weakened one rule at a time and the DB reset, the guard assertion went red (no `expires_at > now()` → test 14 "expired token returns null"; open select policy → tests 18, 26, 39; open insert policy → 19, 39, 70; 14-day CHECK weakened → 27-28; trigger changed to 365 days → migration/seed failures), and the unweakened migration is green (161 tests). The in-file canaries (function without expiry clause, no trigger, no CHECK, open select/insert policies) passed in the normal run.
- implement p1 — `npm run lint` failed with 22 `astro:env` unresolved-type errors on a fresh worktree → ran `npx astro sync` (generates .astro types, gitignored) — pre-existing, not caused by this slice.

- implement p2 — Exec mode / commit message → in this context, approved as proposed — autonomy contract.
- implement p2 — Rate-limit key when `CF-Connecting-IP` is missing → `"unknown"` via `??` (lint prefers it over `||`) — an empty-string header is not expected from Cloudflare.

- implement p3 — Exec mode / commit message / manual gate → in this context, approved as proposed, manual rows left unticked — autonomy contract (see NEEDS HUMAN CHECK).
- implement p3 — `/summary/share` is an `.astro` page, but a top-level `return Astro.redirect(...)` crashes `eslint` (typescript-eslint `no-misused-promises` on Astro frontmatter) → the logic lives in an async `createShare()` returning `{redirect}` or `{url, expiry}`; redirects are sent as status 302 + `Location` header and the page body is not rendered — same behaviour, lint-clean.
- implement p3 — Rate-limit binding typing → `declare namespace Cloudflare { interface Env {...} }` and `declare module "cloudflare:workers"` in `src/env.d.ts` (no `@cloudflare/workers-types` dependency in the repo, no new package).
- implement p3 — Row 3.2 (`/summary` text unchanged) → verified: visible text captured from the built preview before and after the change with the same data (script in the session scratchpad); after masking dates the only difference is the new "Udostępnij lekarzowi" card. The two captures straddled midnight Warsaw time, so every relative date moved one day; masking dates removes that noise.
- implement p3 — Row 3.3 → verified with curl against `npm run preview` + local Supabase: valid token 200 with `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, noindex and referrer meta tags, the weight 82,5, the notice, and the owner's email absent; malformed, unknown and DB-expired tokens return 404 with identical bodies and the same three headers; anonymous GET and POST of `/summary/share` → 302 `/auth/signin`; signed-in GET → 302 `/summary`; POST without consent → `/summary?error=share_consent_required`; lifetime 30 → `share_lifetime_invalid`; create → 200 with `no-store` and `no-referrer`, the URL and the expiry (7 days ahead, Warsaw time).
- implement p3 — Row 3.4 → verified: 40 rapid requests to one `/shared/<token>` from localhost gave 404 ×28 then 429 ×12 (the limit of 30 per 60 s includes earlier requests in the same minute); the 429 response carries `Retry-After: 60` and the three privacy headers. The workerd preview enforces the binding.
- implement p3 — Test data left in the local DB by these checks → deleted (`chk-`/`cap-` accounts, shares cascade).
- implement p4 — Rows 4.1–4.3 → verified locally: `npm run smoke` against `npm run preview` + freshly reset local Supabase passed all steps (create, anonymous read, tampered token 404, 404 after account deletion); afterwards `auth.users`, `public.profiles`, `public.doses` and `public.summary_shares` all had 0 rows; `npm run lint`, `npm test` (362), `npx astro check` (0 errors), `npm run build` and `npm run test:db` (161 pgTAP tests) pass.
- implement p4 — Exec mode / commit message → in this context, approved as proposed — autonomy contract.
- FOLLOW-UP: `.dev.vars` was created in the worktree for local checks (gitignored, local-demo keys only); `context/foundation/roadmap.md` is left modified but unstaged (S-44 flipped to `in-progress`; it carried uncommitted orchestrator edits before this run).
- implement end — 2 Progress rows pending (3.5, 3.6) → proceed to epilogue (not pause) — both are browser, native-speaker and legal checks the contract says to leave unticked and list under NEEDS HUMAN CHECK.

## NEEDS HUMAN CHECK

- 3.5 — Browser user: open `/summary` (consent card), create a link (`/summary/share`) and open the link in a private window, in light and dark mode at phone width (~375 px). Check: radio chips and the consent checkbox are usable, the link field is selectable, nothing overflows, colours are readable in both modes.
- 3.6 — Native Polish speaker: read every new string in `src/lib/errors.ts` — `SHARE_COPY`, `SHARED_SUMMARY_COPY`, `share_consent_required`, `share_lifetime_invalid`, `share_failed`. Legal reviewer: the consent text (`SHARE_COPY.consent`) and the explanation (`SHARE_COPY.explanation`, including that the link cannot be ended early) before production; privacy notice, DPIA (Open Roadmap Question 8) gate release.
- 3.6 (added by impl-review round 2, F2) — The consent-copy change needs the same native-speaker and legal read as the rest of `SHARE_COPY`: the revised `SHARE_COPY.explanation` ("…także wpisy dodane już po utworzeniu linku… Przestaje działać po upływie wybranego czasu albo po usunięciu konta.") and `SHARE_COPY.consent` ("…mojego podsumowania, także wpisów dodanych później…"): the link shows live data, not a snapshot.
- FOLLOW-UP (from p3): the "Link działa do" label and the shared page's "Link ważny do" differ in wording; harmonize in the native-speaker read.
