<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: End a share link early

- **Plan**: context/changes/summary-share-revoke/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-10-31
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 3 observations

Independent review (Opus) of the Sonnet implementation: the diff `milestone/trends-and-sharing-link..HEAD` (commits 7b0b158…975ede7) was read directly; the implementer's notes were used only to locate evidence, never as proof.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Focus checks (requested by the orchestrator)

| Check                                                                                | Result | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------ | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Column grant limits UPDATE to `revoked_at`                                           | PASS   | Live local DB probe (rolled back): `has_column_privilege(authenticated, …, 'UPDATE')` true only for `revoked_at`; false for `id, user_id, token_hash, lifetime_days, created_at, expires_at`; table-level UPDATE false; anon has no UPDATE on any column. Migration revokes table-wide UPDATE before granting the one column.                                                                                                                                                                                                                               |
| Crafted request cannot change `expires_at`, `token_hash`, `user_id`, `lifetime_days` | PASS   | pgTAP `summary_share_revoke` asserts 42501 for each (plus `created_at`). Probe: a PostgREST-style upsert `insert … on conflict (id) do update set expires_at = …` as the owner → `permission denied for table summary_shares`. An upsert setting `revoked_at` passes through the revoke trigger (DB time), so it is equivalent to the route.                                                                                                                                                                                                                |
| `shared_summary` still `security definer`, `search_path = ''`, same grants           | PASS   | Function body diffed against S-44: the only change is `and s.revoked_at is null` (plus `create or replace`). `revoke all … from public, anon, authenticated; grant execute … to anon, authenticated` repeated; pgTAP pins `prosecdef` and `proconfig` in both the S-44 suite and the new suite.                                                                                                                                                                                                                                                             |
| Revoked link gives the same 404 as an unknown one                                    | PASS   | `/shared/[token].astro` unchanged in the diff; function returns null for revoked like for unknown/expired, so the page takes the same branch. pgTAP `the ended link returns null`; smoke step `the ended share link answers 404 at once`; recorded curl check compared bodies.                                                                                                                                                                                                                                                                              |
| List and page HTML never expose `token_hash`, a raw token or URL                     | PASS   | `activeSharesQuery` selects `id, lifetime_days, created_at, expires_at` (pinned in `summary-share.repo.test.ts`); `activeSharesView` exposes only `id, lifetimeLabel, createdAt, expiresAt` (unit test on keys); `summary.repo.test.ts` pins no `token_hash`/`shareUrl`/`/shared/` in the page; smoke checks neither token is in `/summary`.                                                                                                                                                                                                                |
| Another account cannot learn whether a link id exists                                | PASS   | Route filters by id + `user_id` + `revoked_at is null` under RLS (select + update own); 0 rows for foreign, unknown or ended ids → one code `share_not_active`. The 55000 trigger error can only fire on a row the caller can already see (own row), so it is no oracle.                                                                                                                                                                                                                                                                                    |
| CSRF / origin on the new POST route                                                  | PASS   | `astro.config.mjs` does not override `security.checkOrigin`; the installed Astro default is `true`, so cross-site form POSTs are rejected before the handler. Same posture as every other `/api/*` form route (e.g. `api/weights/delete.ts`).                                                                                                                                                                                                                                                                                                               |
| Rewritten S-44 pgTAP assertions still prove their claim                              | PASS   | B: filtered `revoked_at` update → 0 rows, `lifetime_days` → 42501 (column privilege), and a new unfiltered update (reads no column, so only `summary_shares_update_own` decides) → exactly 1 row (B's own) — proves the update policy's `using`. A: own end → 1 row (positive control), `lifetime_days` → 42501. Update canary with an open policy flips A's active share to ended, and the earlier "A share still active after B attacks" assertion makes it non-vacuous. Implementer's red runs recorded; consistent with what the assertions can detect. |
| Rate limit and headers on the shared page unchanged                                  | PASS   | `src/pages/shared/[token].astro`, `checkShareRateLimit` and `src/middleware.ts` have no diff.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Consent and explanation copy truthful, no advice                                     | PASS   | Explanation now says the link can be ended earlier on this page and stops on expiry, on ending, or on account deletion; consent adds "albo zakończenia". `revokeNote` ("działać od razu… nie można cofnąć") matches the trigger (no un-revoke). No other surface still says a link cannot be ended (grep). No advice, no legal or medical claims. Native-speaker/legal read remains NEEDS HUMAN CHECK 3.4.                                                                                                                                                  |

## Success criteria

Re-run in this review (2026-10-31): `npm run lint` 0 errors; `npx astro check` 0 errors / 0 warnings; `npm run build` complete; `npm test` 385/385; `npm run test:db` 7 files, 203 tests, PASS. `supabase db reset` not run (orchestrator instruction; shared local DB). Smoke not re-run (no app code changed in this review).

Progress: 1.1 (clean `db reset`) unticked and listed under NEEDS HUMAN CHECK; 3.3 and 3.4 unticked and listed. 3.2, 4.1, 4.2 ticked with recorded evidence in `decisions.md` ("Verification round 2"); the ad-hoc 3.2 script is not committed, but its checks overlap the committed smoke steps.

## Findings

### F1 — Active links beyond the newest 20 cannot be ended directly

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/summary-share.ts:123 (`ACTIVE_SHARE_LIST_LIMIT`), src/pages/summary.astro:234
- **Detail**: The list shows the 20 newest active links and link creation is uncapped (S-44 impl-review F2, FOLLOW-UP). A user with 21+ active links cannot end an older (possibly leaked) link without first ending newer ones; the note "Pokazujemy 20 najnowszych linków." does not say so. Unlikely in practice (each link needs a consent form POST, max 14 days), and the copy "Link możesz zakończyć wcześniej na tej stronie" stays true eventually. Same root class as S-44 F2 (uncapped creation).
- **Fix**: Resolve with the existing creation-cap FOLLOW-UP (cap active links per account at or below the list cap).
- **Decision**: ACCEPTED-AS-RULE: Cap user-created rows at or below the list that is the only place to act on them — no code change (creation cap stays the existing FOLLOW-UP).

### F2 — Client can choose `revoked_at` on INSERT

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261031120000_summary_shares_revoke.sql:34
- **Detail**: The revoke trigger is `before update` only and `authenticated` keeps INSERT on all columns. Probe: an owner insert with `revoked_at = '2000-01-01'` is stored as sent. The link is dead from birth, so there is no exposure, but "revocation time is the database's" holds only for updates.
- **Fix**: In a later change, null `revoked_at` in the S-44 insert trigger (or column-limit INSERT).
- **Decision**: SKIPPED — observation, no security impact; FOLLOW-UP recorded in decisions.md.

### F3 — Ending an expired (not revoked) link reports success

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/api/summary/shares/revoke.ts:31-35
- **Detail**: The route filters `revoked_at is null` but not expiry (matching the plan's route contract), while `decisions.md` says an expired link gets `share_not_active`. A stale page posting an expired link's id gets "Link został zakończony. Przestał działać." — true, harmless.
- **Fix**: None needed; the plan contract is what was built.
- **Decision**: SKIPPED — observation, behaviour is truthful.

## Triage summary

- Fixed: none
- Rule: F1 (lesson only)
- Skipped: F2, F3
