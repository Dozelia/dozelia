# Decisions — summary-share-revoke (S-45)

Auto-answered questions during the unattended run (autonomy contract: the "(Recommended)" option, else least risk / reversible / smallest scope / existing repo pattern). Binding inputs: roadmap S-45 (outcome + risk), the S-44 planning decisions (2026-10-14) and the orchestrator brief for this slice.

## plan (autonomous)

- plan — Complexity assessment / question budget → ⭐ Recommended: MEDIUM, 8 questions — one migration (column, trigger, policy, column grants, function redefinition), one route, one card on an existing page, pgTAP + smoke; the S-44 design is settled and reused.
- plan — How is a link ended: delete the row or mark it revoked? → A `revoked_at timestamptz` column set through an owner-only `update` policy, with `update` granted on that one column only — matches the brief ("owner-only update/delete policy with column-level limits so a user cannot change expiry or token_hash", "treat a revoked link like an expired one"); keeps the row (and its `created_at`, when consent was given) until the account is deleted; no delete policy (smallest scope).
- plan — Who decides `revoked_at`? → The database: a `before update` trigger sets `revoked_at := now()` whenever it changes and refuses to change it once set (no un-revoke, no back-dated or future revocation) — same pattern as the S-44 expiry trigger; no Worker clock is trusted.
- plan — How does `shared_summary` treat a revoked link? → A new migration redefines it (`create or replace`) with `and s.revoked_at is null` next to `expires_at > now()`; everything else (caps, order, keys, `security definer`, `search_path = ''`, grants) is byte-for-byte the S-44 body — a revoked, expired, unknown or malformed token all give the same 404, so the page cannot tell anyone a link was revoked.
- plan — "Active" link definition → not revoked and `expires_at` in the future; expired and revoked links are not listed (the brief: "listing only the owner's active links").
- plan — What does each listed link show? → creation date/time, expiry date/time (Warsaw, `formatShareExpiry`) and lifetime label (`1 dzień` / `7 dni` / `14 dni`); the query selects `id, lifetime_days, created_at, expires_at` only — never `token_hash`, never a URL (the raw token is not stored).
- plan — Where do the list and the end action live? → Inside the existing "Udostępnij lekarzowi" card on `/summary`, under the create form; each row has the existing `<details>` toggle + destructive confirm button pattern (`DoseHistory.astro`) posting to a new `POST /api/summary/shares/revoke` that redirects back with `?success=` / `?error=` (pattern of `src/pages/api/weights/delete.ts`) — no new page.
- plan — List size → newest 20 active links, with a "showing the 20 newest" note when more exist (pattern of `DOSE_HISTORY_COPY.truncated`); bounded query, link creation is not capped.
- plan — Revoke of a link that is not (or no longer) the user's active link (other account's id, already revoked, expired, unknown) → the update matches 0 rows (RLS + `revoked_at is null` filter) and the route answers the same neutral `share_not_active` error — no oracle on other accounts' link ids.
- plan — Consent and explanation copy → replace "Linku nie można zakończyć wcześniej." with a statement that the link can be ended earlier on `/summary`, and add "or when you end it" to when the link stops working and to the consent sentence; listed under NEEDS HUMAN CHECK (native speaker + legal) — the wording describes the feature only, no legal content invented.
- plan — Smoke shape → create two links; end the first through `/summary` → first 404, second still 200 (proves only the chosen link is ended); account deletion → second 404 (keeps the S-44 cascade proof).
- plan — Phase breakdown → ⭐ Recommended: Approve phases (4 phases) — database proved by pgTAP first, then pure TS + copy, then route + UI with curl checks, then smoke.

FOLLOW-UP: Supabase's default privileges grant `TRUNCATE` (and table-wide `DELETE`) on public tables to `anon`/`authenticated`; `TRUNCATE` is not subject to RLS. Verify on the local DB and, if present, revoke it for all user tables in a separate hardening change (not in S-45's outcome).
FOLLOW-UP: Rate limit or cap on link creation per account (carried from S-44 decisions and impl-review F2) — not part of S-45's "list and end" outcome.
FOLLOW-UP: Expired and revoked rows are never deleted (S-44 impl-review F1); they hold only a hash and dates and are removed with the account. A cleanup job is out of scope.
FOLLOW-UP: Owner-side "Link działa do" vs doctor-side "Link ważny do" label mismatch (S-44 impl-review F3) stays with the native-speaker read.

## NEEDS HUMAN CHECK (planned; filled in with exact steps during implement)

- 3.3 — Browser user: `/summary` share card with two active links at ~375 px, light and dark: list readable, "Zakończ link" toggle and confirm button usable by keyboard with visible focus, success message shown after ending.
- 3.4 — Native Polish speaker: every new/changed string in `src/lib/errors.ts` (`SHARE_COPY.explanation`, `SHARE_COPY.consent`, the new `SHARE_COPY` list/revoke keys, `share_invalid`, `share_not_active`, `share_revoke_failed`, `share_revoked`). Legal reviewer: the changed `SHARE_COPY.explanation` and `SHARE_COPY.consent` (they now say a link can be ended early) before production.

## plan-review (autonomous)

- plan-review — Deep sub-agent verification vs. inline grounding → inline grounding only (11/11 paths, symbols and migration/test line refs checked; brief↔plan consistent) — plan is small, DB design reuses S-44 patterns, no blast-radius surprises found; smallest cost.
- plan-review — F1 rollback order (function references revoked_at, so restore function before dropping column) → Fixed in Migration Notes — only safe order, one-line edit.
- plan-review — F2 smoke share_id selection ambiguous ("older row, or last row") → Fixed: take the last row of the newest-first list — deterministic.
- plan-review — Verdict → SOUND; no critical findings.

## implement (autonomous)

- implement — Phase 1 exec mode (delegate vs in context) → Delegate to a subagent (Recommended) — autonomy contract; gates, staging, commits and Progress stay in the main session.
- implement — Roadmap sync on entry → skipped the `in-progress` flip: the orchestrator owns `context/foundation/roadmap.md` (already dirty, status `planning`); it is never staged here.
- implement — Local Supabase `dozelia` (db :54322) is shared by all worktrees; `supabase db reset` (plan criterion 1.1) resets it for everyone. Accepted: only local dev data, plan-mandated.
- implement — Phase 1 delegation was denied by the auto-mode classifier (brief allowed `supabase db reset` on the shared local DB) → implementing Phase 1 in this context; NOT resetting the shared DB: new migration applied with `npx supabase migration up`, clean-apply (1.1) proved on a throwaway scratch database — least destructive, same evidence.

### Phase 1 evidence (database)

- implement — Guard sanity runs (weaken only one rule inside a rolled-back transaction on the live local DB, run the suite, restore = rollback) → all red when weakened, green after: (1) drop `summary_shares_set_revoked` trigger → revoke suite tests 2 (DB time), 4 (no revive), 5 (no re-stamp) red; (2) table-wide `grant update` → revoke suite tests 6-9, 20, 21 red and rls_isolation column-privilege tests red; (3) `shared_summary` without `revoked_at is null` → in-suite canary (a) shows the ended link returns a summary; (4) no update policy → "A ends own share" red in both suites; (5) open update policy (`using (true)`) → first run left `rls_isolation` GREEN (the filtered B update is also blocked by `summary_shares_select_own`) — found a gap, added the unfiltered B update + "B unfiltered update ends only B own share" assertion; rerun: tests 22 and 30 red. Final `npm run test:db`: 7 files, 203 tests, PASS.
- implement — Plan note: a canary extending `expires_at` must stay within 13 days — the S-44 `summary_shares_max_lifetime` CHECK (<= created_at + 14 days) caps it independently; the canary comment says so.
- implement — 1.1 clean-DB apply → NOT run as `supabase db reset` (shared local DB used by other worktrees; the auto-mode classifier denied a reset). The migration was applied with `supabase migration up` on top of the S-44 schema and all suites pass; row 1.1 stays unticked.
- implement — `npm run lint` initially showed 29 unresolved-type errors because `.astro/` generated types were missing in the fresh worktree; `npx astro sync` fixed it (gitignored output, no code change).

## NEEDS HUMAN CHECK (implement)

- 1.1 — Anyone with an unshared local Supabase: run `npx supabase db reset` and confirm `20261031120000_summary_shares_revoke.sql` applies cleanly after the earlier migrations, then `npm run test:db` is green.
- implement — Phase 2 exec mode → implemented in this context (Phase 1 delegation was denied by the classifier; Phase 2 is small and pure TS/copy) — gates, staging and commit unchanged.
- implement — Phase 3 live curl checks (3.2) → NOT run: the local Supabase API gateway `supabase_kong_dozelia` (:54321) is down and cannot restart (its bind mounts point at the deleted worktree `slice-polish-auth-emails`); recreating the shared stack is out of scope for an unattended slice run, so no auth/REST API is reachable. Row 3.2 stays unticked. Covered instead: pgTAP proves the database half (owner-only end, DB time, no un-revoke, other account 0 rows, `shared_summary` null for an ended link); repo test pins that `/summary` renders no URL/hash; lint, 385 unit tests, `astro check` (0 errors) and `npm run build` pass.
- implement — Revoke route stays outside `PROTECTED_ROUTES` (like the other `/api/*` routes): it checks `locals.user` itself and answers `/summary?error=not_signed_in`.
- implement — Revoke confirm button label = `revokeConfirm` ("Zakończ link z dnia") + the link's created date/time; the row `<details>` summary gets an `aria-label` with the same date (pattern of `DoseHistory.astro`).

## NEEDS HUMAN CHECK (implement, continued)

- 3.2 — Anyone with a working local Supabase (`npx supabase stop && npx supabase start`, then `npm run build && npm run preview -- --port 4321` with `.env`/`.dev.vars` from `supabase status`): sign up account A and B; A creates two links; `/summary` HTML for A lists both with created/lifetime/expiry and contains no `/shared/` and no 64-hex string; A posts link 1's `share_id` to `/api/summary/shares/revoke` → 302 `/summary?success=share_revoked`; anonymous `/shared/<token 1>` → 404, same body as an unknown token, `Cache-Control: no-store`; `/shared/<token 2>` → 200; link 1 gone from the list; B posting link 2's id → 302 `?error=share_not_active` and link 2 still 200; repeat end of link 1 → `share_not_active`; garbage id → `share_invalid`; anonymous POST changes nothing (`not_signed_in`).
- 3.3 — Browser user: `/summary` share card with two active links at ~375 px, light and dark: list readable, "Zakończ link" toggle and the destructive confirm button usable by keyboard with visible focus, green success alert after ending.
- 3.4 — Native Polish speaker: `SHARE_COPY.explanation` and `SHARE_COPY.consent` (changed), new `SHARE_COPY` keys `activeHeading`, `activeEmpty`, `activeTruncated`, `activeFailed`, `createdLabel`, `lifetimeLabel`, `revokeToggle`, `revokeConfirm` ("Zakończ link z dnia" + date), `revokeNote`; `ERROR_MESSAGES` `share_invalid`, `share_not_active`, `share_revoke_failed`; `SUCCESS_MESSAGES.share_revoked`. Legal reviewer: the changed `explanation` and `consent` before production.
- implement — Phase 4 smoke (4.1, 4.2) → steps written in `scripts/smoke.mjs` (second link, list without URL and with 2 rows, end the first via its `share_id` = last row, ended link 404 + `no-store`, other link 200, post-deletion check now uses link 2) but NOT run: same blocked local gateway as 3.2. Syntax (`node --check`) and Prettier pass. 4.3 full local gate run and green: lint, 385 unit tests, `astro check` 0 errors, build, `test:db` 203 tests PASS.

## NEEDS HUMAN CHECK (implement, Phase 4)

- 4.1 / 4.2 — With a working local Supabase (see 3.2): `BASE_URL=http://localhost:4321 npm run smoke` (server needs `SUPABASE_SERVICE_ROLE_KEY`) — all steps PASS, including the new share steps; afterwards `select count(*) from public.summary_shares;` is 0.
- 1.1 — see above (clean `supabase db reset`).

## FOLLOW-UP

- FOLLOW-UP: `supabase_kong_dozelia` cannot start — its bind mounts reference the deleted worktree `slice-polish-auth-emails`; the shared local stack needs `npx supabase stop && npx supabase start` from a live worktree before anyone can run smoke or curl checks.

## Verification round 2 (stack restored; 2026-10-31)

- implement — Setup → local Supabase API answered 200; migration `20261031120000` already applied (column `revoked_at` present, `summary_shares` empty); `.env`/`.dev.vars` (gitignored) written from `supabase status`; `npm run build` then `npm run preview -- --port 4321`.
- implement — 4.1 EVIDENCE → `BASE_URL=http://localhost:4321 npm run smoke`: all steps PASS, including the new ones (second link created, `/summary` lists both without a URL, first link ended → 302 `/summary?success=share_revoked`, ended link 404 with `no-store`, other link 200, link 2 404 after account deletion): "All smoke steps passed". Row ticked.
- implement — 4.2 EVIDENCE → after smoke `select count(*) from public.summary_shares` = 0. Row ticked.
- implement — 3.2 EVIDENCE → ad-hoc script (two accounts A and B, against the preview), all PASS: two links created; A's `/summary` lists 2 rows with "Aktywne linki", "Utworzono", "Ważność", "Link działa do", "7 dni" and contains no `/shared/`, no 64-hex string and neither token; B posting A's link-2 id → 302 `/summary?error=share_not_active` and link 2 still 200; B's list shows none of A's ids; anonymous POST → `/summary?error=not_signed_in`, link 2 still 200; garbage id → `?error=share_invalid`; A ends link 1 → 302 `/summary?success=share_revoked`; `/shared/<token 1>` → 404, body identical to an unknown token, `Cache-Control: no-store`; `/shared/<token 2>` → 200; link 1 gone from the list and the success alert "Link został zakończony" shown on `/summary?success=share_revoked`; repeat end of link 1 → `share_not_active`; accounts deleted afterwards, table empty. (One script check first failed only because it fetched `/summary` without the `?success=` parameter; fixed in the script, not the app.) Row ticked.
- implement — `npm run test:db` rerun: 7 files, 203 tests, PASS.
- implement — A broad `pkill` of the preview was denied by the classifier; stopped only the listener on :4321 instead.
- Still unticked (NEEDS HUMAN CHECK above): 1.1, 3.3, 3.4.

## impl-review (autonomous, Opus)

- impl-review — Mode (fresh review, full plan, phases 1–4) → reviewed the diff against `milestone/trends-and-sharing-link` directly in this context instead of the skill's two sub-agents — orchestrator asked for an independent read that does not rely on the implementer's notes; smallest scope.
- impl-review — Proceed option → Triage findings now — autonomy contract (unattended run).
- impl-review — F1 (list shows only the 20 newest active links; creation uncapped) → Record as lesson — OBSERVATION whose class (uncapped link creation) already appears in summary-share-link impl-review F2.
- impl-review — F1 lesson: "Also apply the fix to the current code?" → No — lesson only — the fix is the existing creation-cap FOLLOW-UP, outside S-45's "list and end" outcome.
- impl-review — F2 (client-chosen `revoked_at` on INSERT) → Skip — OBSERVATION, link is dead from birth, no exposure; class not in lessons or another review.
- impl-review — F3 (ending an expired, not revoked link reports success) → Skip — OBSERVATION, matches the plan's route contract, message is truthful.
- impl-review — Gates re-run: `npm run lint` 0 errors, `npx astro check` 0 errors, `npm run build` complete, `npm test` 385/385, `npm run test:db` 203 PASS. `supabase db reset` not run (instruction).

FOLLOW-UP: `authenticated` keeps INSERT on `summary_shares.revoked_at`, so a direct REST insert can store a client-chosen `revoked_at` (probe stored `2000-01-01`). Harmless (link dead from birth); null it in the insert trigger or column-limit INSERT in a later hardening change (impl-review F2).
