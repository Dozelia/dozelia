# Multi-drug Dose Log — Plan Brief

> Full plan: `context/changes/multi-drug-dose-log/plan.md`

## What & Why

Roadmap slice S-06: users on Mounjaro or Wegovy cannot log a dose today, because only Ozempic is accepted. This slice lets the user choose Ozempic, Mounjaro or Wegovy, validates the choice and stores it. That is the prerequisite for per-drug cycle-day rules (S-07) and per-drug taper ladders (S-08).

## Starting Point

Ozempic is hard-coded in four places: the `doses.drug` check constraint, the `Drug` type, the API's `z.literal("ozempic")`, and a hidden form input on the dashboard. The dashboard doesn't read or show the stored drug.

## Desired End State

A user with no dose picks a medication from three unselected radio options, enters the date and logs the dose. The dashboard then shows the drug name next to the cycle day. Invalid or missing drug values are rejected at both the API and DB layers. Existing Ozempic doses are unaffected.

## Key Decisions Made

| Decision             | Choice                                                     | Why (1 sentence)                                                                     |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Picker UX            | Required radio group, nothing preselected                  | A silent default could store the wrong drug, which S-07/S-08 rules would then use.   |
| Dashboard            | Show the latest dose's drug name                           | Gives the user end-to-end confirmation, and S-07 needs the drug on the dashboard.    |
| DB enforcement       | Widen check constraint (named `doses_drug_allowed_values`) | Matches the existing widen-dietary-exclusions pattern and keeps existing rows valid. |
| Source of truth      | `DRUGS` + `DRUG_LABELS` in `src/lib/drugs.ts`              | Type, zod enum and radio markup can't drift apart.                                   |
| Missing/unknown drug | Redirect with "Choose your medication"                     | Reuses the existing `?error=` banner pattern.                                        |

## Scope

**In scope:** DB check migration, `Drug`/`Dose` types, drug list module, API zod enum, dashboard radio group, drug display on the dashboard.

**Out of scope:** per-drug cycle-day/missed-dose rules (S-07), per-drug taper ladder and `/taper` wording (S-08), dose amount, editing a dose's drug, dose history, Postgres enum or lookup table.

## Architecture / Approach

The flow is form radio (`name="drug"`) → `POST /api/doses` → `z.enum(DRUGS)` → Supabase insert → check constraint. The dashboard selects `drug` with the latest dose and renders `DRUG_LABELS[drug]`. The work runs bottom-up: data and API first, then UI.

## Phases at a Glance

| Phase                         | What it delivers                                  | Key risk                                                     |
| ----------------------------- | ------------------------------------------------- | ------------------------------------------------------------ |
| 1. Data and API               | DB, types and API accept all three drugs          | Auto-generated constraint name `doses_drug_check` must match |
| 2. Dashboard Form and Display | Radio picker and drug shown in the cycle-day card | Radio styling and accessibility in the glass card layout     |

**Prerequisites:** local Supabase (Docker) for migration verification.
**Estimated effort:** ~1 session across 2 small phases.

## Open Risks & Assumptions

- Assumes the inline check is named `doses_drug_check` (the Postgres default). Verify with `\d public.doses` before applying.
- Users on Mounjaro/Wegovy will still see the 7-day cycle and the Ozempic taper ladder until S-07/S-08 land. This was accepted in the roadmap sequencing.

## Success Criteria (Summary)

- A user can log a dose as Ozempic, Mounjaro or Wegovy and sees that drug on the dashboard.
- Invalid or missing drug values never reach the database. Existing Ozempic data keeps working.
- Lint, `astro check` and build stay green.
