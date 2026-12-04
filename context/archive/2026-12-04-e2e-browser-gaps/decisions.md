# Decisions — e2e-browser-gaps

## Manual browser checks now covered by Playwright

Archived folders are read-only, so the coverage is recorded here. "Covered" means the functional part of
the check; visual parts (width, light/dark, focus outline, screen-reader voice) stay manual and are out of
scope for E2E (test-plan §5).

| Archived check                             | What it asked                                         | Covered by                                                                  | Remaining manual part                       |
| ------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------------------------- |
| `2026-10-31-profile-taper-r2` 2.8          | Delete button disabled until exactly `DELETE`         | `delete-guard.spec.ts` (both tests)                                         | "muted, dashed" look                        |
| `2026-11-01-share-link-copy` 2.8           | Copy button copies the link, label "Skopiowano"       | `share-link.spec.ts` (from `e2e-first-session`)                             | 360 px, light/dark, screen-reader voice     |
| `2026-11-01-share-link-copy` 2.9           | No button without JavaScript                          | `share-copy-fallbacks.spec.ts` › without JavaScript…                        | —                                           |
| `2026-11-01-share-link-copy` 2.10          | Refused clipboard selects the whole link              | `share-copy-fallbacks.spec.ts` › a refused clipboard…                       | non-secure context (plain http on a LAN IP) |
| `2026-11-01-share-link-copy` 2.11          | No storage, network or console activity while copying | not covered                                                                 | all                                         |
| `2026-10-11-dashboard-token-contract` 3.11 | Nausea toggle, log a dose, delete a dose              | `first-session.spec.ts` (toggle, dose), `dose-edit-delete.spec.ts` (delete) | —                                           |
| `2026-10-11-dashboard-token-contract` 3.12 | Sign up, delete the account, land on `/?deleted=1`    | `first-session.spec.ts` (from `e2e-first-session`)                          | info Banner legibility                      |
| `2026-10-12-nausea-day-log` 3.6            | Tick nausea → ticked after reload, lighter meals      | `first-session.spec.ts`                                                     | focus outline, dark mode                    |
| `2026-10-31-dashboard-hierarchy` 3.11      | Plan greys while saving, box ticked after reload      | `first-session.spec.ts` (ticked after reload)                               | grey-while-saving look, layout              |
| `2026-10-31-summary-share-revoke` 3.3      | End a link, success message                           | `share-link.spec.ts`                                                        | 375 px, light/dark, keyboard focus          |

## Deviations from the plan

- The suite has 11 tests, not the 9 the plan estimated: phase 1 split auth validation, the delete guard and
  the copy fallbacks into two tests each.
- Phase 3 changed no files; its Progress rows point at `8a1ecd8`, the head CI verified on PR #38 (smoke green,
  13 passed, auth requests 9/10, no rate-limit errors, empty-DB 0).
