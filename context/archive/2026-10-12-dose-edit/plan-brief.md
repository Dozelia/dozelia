# Dose Edit — Plan Brief

> Full plan: `context/changes/dose-edit/plan.md`

## What & Why

Roadmap S-28 (PRD MS-01, FR-003, FR-004): the user can correct the drug or date of the dose the dashboard shows, and the cycle day, next-dose-due and meal plan follow. It proves the PRD guardrail that a wrong entry can be corrected, while the dose stays editable by its owner only.

## Starting Point

`public.doses` has select/insert/delete policies but no update policy. The S-27 trigger already refuses duplicate keys on insert and update (23505 → `dose_duplicate`). The dashboard picks the latest dose by `dose_date desc, created_at desc` and computes everything from it. The one copy catalogue (`src/lib/errors.ts`) is not yet in the English-string scan.

## Desired End State

"Popraw tę dawkę" in the dose card opens the shared dose form prefilled; saving redirects to "Zapisano zmiany w dawce." A future date, a duplicate, a non-latest or foreign dose are refused. Another account's update changes 0 rows; an owner cannot hand a dose to someone else. An edit that makes another dose the latest shows that dose and its cycle day.

## Key Decisions Made

| Decision           | Choice                                                                      | Why (1 sentence)                                                       |
| ------------------ | --------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Editable doses     | Latest only, enforced in the route against the dashboard's latest query     | Makes the decided scope real against stale tabs and crafted POSTs.     |
| Not-latest message | Reuse `dose_invalid`                                                        | Rare path; no new wording to check.                                    |
| RLS                | `doses_update_own` for update to authenticated, USING + WITH CHECK owner    | Owner-only, blocks re-assigning a dose; matches existing policy style. |
| Duplicate / future | Reuse S-27 trigger + shared `DoseFieldsSchema` (`todayInWarsaw`)            | Same rules as a new dose by construction.                              |
| Copy               | `SUCCESS_MESSAGES`, `DOSE_EDIT_COPY` in `errors.ts`; `errors.ts` joins scan | The existing catalogue, pinned and scanned; it scans clean today.      |
| Cycle-day proof    | Shared `latestDoseQuery`, pgTAP ordering check, unit case, preview curl     | Ordering (SQL) + arithmetic (TS) + end-to-end HTML.                    |
| UI                 | Reuse `DoseLogForm` in a `<details>` disclosure                             | No React island; one dose form.                                        |

## Scope

**In scope:** update policy migration; isolation + duplicate pgTAP extensions with canary; `src/lib/services/doses.ts`; `POST /api/doses/update`; catalogue + tests + scan scope; `DoseLogForm` props; dashboard edit disclosure and success message.

**Out of scope:** older doses / dose history; trigger or ordering changes; moving the delete button; production migration.

## Architecture / Approach

Dashboard `<details>` → `DoseLogForm` (action `/api/doses/update`, hidden `dose_id`) → zod (`DoseFieldsSchema` + uuid) → latest-dose check → `update … eq(id, user_id).select("id")` → RLS + S-27 trigger → redirect `success=dose_updated` or a catalogue error code.

## Phases at a Glance

| Phase                        | What it delivers                                              | Key risk                                            |
| ---------------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| 1. Database rule and proof   | Update policy, isolation + WITH CHECK proof, canary, ordering | Positive-control update disturbing existing asserts |
| 2. Edit route, form and copy | Route, form reuse, dashboard edit, catalogue + scan           | Duplicate input ids; wording needs a native speaker |

**Prerequisites:** local Supabase running (`npx supabase start`); S-27 merged (it is).
**Estimated effort:** ~1 session across 2 phases.

## Open Risks & Assumptions

- Same-date tiebreak after an edit follows the existing `created_at desc` rule (unchanged by design).
- New wording needs a native-speaker check; production migration is a human step.

## Success Criteria (Summary)

- The latest dose's drug and date can be corrected; the dashboard follows, including when another dose becomes the latest.
- Future dates, duplicates, non-latest and foreign doses are refused; data unchanged.
- `npm test`, lint, `astro check`, build and `npm run test:db` pass, with the update policy proven by tests and a canary.
