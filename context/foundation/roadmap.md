---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-05
prd_version: 1
main_goal: speed
top_blocker: decisions
milestone_id: all-three-drugs-supported
milestone_seq: 2
milestone_status: done
---

# Roadmap: Dozelia

> Derived from `context/foundation/prd.md` (v1) + the user's M-2 description + auto-researched codebase baseline.
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-2: All three GLP-1 drugs supported end to end** — Status: done

- **Intent:** Make the product's central promise — the meal plan matches the user's cycle day — true for every drug the PRD names (Ozempic, Mounjaro, Wegovy), not just Ozempic. Today only Ozempic can be logged, the cycle day wraps back to "day 1" after a missed dose, and the meal plan ignores the cycle day entirely.
- **Source materials:** `context/foundation/prd.md` (v1) — the next tranche of FR-004 and PRD Open Question #1 — plus the user's M-2 description (drug-specific dose cycles; check against official prescribing information; ship all three or label the unsupported ones).
- **Done when:** every S-NN below is `done`.
- **Scope anchors:** FR-003, FR-004, FR-006, FR-010, US-01.
- **Prescribing-information check (2026-10-05):** all three drugs are dosed once weekly, so the 7-day cycle length is already correct for each. They differ in dose ladders (Ozempic 0.25 → 0.5 → 1 → 2 mg; Wegovy 0.25 → 0.5 → 1 → 1.7 → 2.4 mg; Mounjaro 2.5 mg stepping up by 2.5 mg to 15 mg, each step held at least 4 weeks) and in the missed-dose window (5 days for Ozempic and Wegovy, 4 days for Mounjaro). All three allow changing the injection day if doses are at least 3 days apart. Sources: Ozempic SmPC (medicines.org.uk/emc/product/9750/smpc), Mounjaro US label (DailyMed set d2d7da5d-ad07-4228-955f-cf7e355c8cc0), Wegovy SmPC (medicines.org.uk/emc/product/102093/smpc). The Wegovy missed-dose window (5 days) was verified against the primary SmPC section 4.2 on 2026-10-05; the Wegovy dose ladder still needs re-verification before S-08 ships.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk, and recurring nausea days, with no dedicated tool linking a dose journal to therapy-aware meal planning. The key insight driving this product: the nutritional goal here is inverted from typical fitness apps — the point isn't restricting food, it's forcing enough protein intake despite a naturally low appetite, which generic calorie calculators don't address.

## North star

**S-07: Cycle day, next-dose-due and the missed-dose window follow a per-drug rule table** — it is the slice that makes the cycle-day promise correct for all three drugs; S-06 only unlocks it, and S-09 builds on it.

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core product hypothesis — placed as early as its Prerequisites allow, because everything else only matters if this works.

## At a glance

| ID   | Change ID            | Outcome (user can …)                                                                                                 | Prerequisites | PRD refs       | Status |
| ---- | -------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------- | -------------- | ------ |
| S-06 | multi-drug-dose-log  | log a dose with Ozempic, Mounjaro or Wegovy                                                                          | —             | FR-003, US-01  | done   |
| S-07 | drug-aware-cycle-day | see a cycle day, next-dose-due and overdue state computed from a per-drug rule table, never wrapping to a fake day 1 | S-06          | FR-004         | done   |
| S-08 | taper-multi-drug     | view the tapering schedule on the correct dose ladder for their drug                                                 | S-06          | FR-010         | done   |
| S-09 | cycle-day-meal-plan  | get a meal plan that varies with their cycle day, not only exclusions and nausea                                     | S-07          | FR-006, FR-004 | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                        | Chain                    | Note                                                                                                       |
| ------ | ---------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------- |
| A      | Drug-correct cycle and meals | `S-06` → `S-07` → `S-09` | Carries the north star `S-07`; sequenced for speed (hard deadline 2026-10-14), `S-09` waits on a decision. |
| B      | Drug-correct therapy exit    | `S-08`                   | Joins Stream A after `S-06`; independent of `S-07`, so it can run in parallel with it.                     |

## Baseline

What's already in place in the codebase as of `2026-10-05` (carried from M-1, re-checked against the code).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR + React islands, Tailwind, shadcn/ui; dashboard, profile and tapering pages (`src/pages/`).
- **Backend / API:** present — Astro API routes with zod validation; `src/pages/api/doses.ts` currently accepts `drug: z.literal("ozempic")`.
- **Data:** present — Supabase Postgres with RLS; `doses.drug` has a check constraint `drug = 'ozempic'` (`supabase/migrations/20260928202417_create_doses_and_meals.sql`).
- **Auth:** present — Supabase SSR auth, protected routes in `src/middleware.ts`.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`), CI on GitHub Actions.
- **Observability:** partial — platform request logs only.

## Foundations

(None. Everything M-2 needs is introduced inside the first vertical slice that uses it.)

## Slices

### S-06: User can log a dose with Ozempic, Mounjaro or Wegovy

- **Outcome:** user can choose Ozempic, Mounjaro or Wegovy when logging a dose, and the choice is validated and stored.
- **Change ID:** `multi-drug-dose-log`
- **PRD refs:** FR-003, US-01
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Touches four places that all hard-code Ozempic (database check constraint, `Drug` type, API schema, dashboard form), so it must widen them together; the DB migration must keep existing Ozempic rows valid.
- **Status:** done

### S-07: Cycle day, next-dose-due and the missed-dose window follow a per-drug rule

- **Outcome:** user sees a cycle day, when the next dose is due and an "overdue by N days" state computed from their drug's rule, instead of a cycle day that wraps back to day 1 after a missed dose.
- **Change ID:** `drug-aware-cycle-day`
- **PRD refs:** FR-004
- **Prerequisites:** S-06
- **Parallel with:** S-08
- **Blockers:** —
- **Unknowns:**
  - Re-verify the Wegovy dose ladder against the primary label before S-08 ships (the 5-day missed-dose window is verified) — Owner: user or implementer. Block: no.
- **Risk:** This is the north star: if the rule table is wrong, every downstream view is wrong. Keep the rule in one reviewed file with a source reference per drug, and replace today's modulo-7 wrap with an explicit overdue state.
- **Status:** done

### S-08: User can view the tapering schedule for their own drug

- **Outcome:** user can view the tapering schedule on the correct dose ladder for Ozempic, Mounjaro or Wegovy; the `/taper` page no longer assumes Ozempic.
- **Change ID:** `taper-multi-drug`
- **PRD refs:** FR-010
- **Prerequisites:** S-06
- **Parallel with:** S-07
- **Blockers:** —
- **Unknowns:**
  - The 4-week step-down rule is still an unconfirmed placeholder — Owner: user, possibly a clinician. Block: no (ships behind the existing "not medical advice" notice).
- **Risk:** Ladders differ a lot (Mounjaro has six levels up to 15 mg), so the schedule length varies by drug; keep the ladders as data in one place next to the cycle rule table.
- **Status:** done

### S-09: User gets a meal plan that varies with their cycle day

- **Outcome:** user's daily meal plan changes with their cycle day (for example lighter, higher-protein choices on the days after the injection), instead of filtering only by exclusions and the nausea toggle.
- **Change ID:** `cycle-day-meal-plan`
- **PRD refs:** FR-006, FR-004
- **Prerequisites:** S-07
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Which meals or meal properties apply on which cycle days, and whether the rule differs per drug — Owner: user, possibly a dietitian. Block: yes (without a rule the slice cannot be planned).
- **Risk:** Today `filterMeals` ignores the cycle day, so the product's core promise ("the plan matches your cycle day") is not yet true; this slice makes it true, but only once a defensible cycle-day rule exists.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID            | Suggested issue title                                 | Ready for `/10x-plan` | Notes                                                     |
| ---------- | -------------------- | ----------------------------------------------------- | --------------------- | --------------------------------------------------------- |
| S-06       | multi-drug-dose-log  | Let users log doses for Ozempic, Mounjaro and Wegovy  | yes                   | Run `/10x-plan multi-drug-dose-log`                       |
| S-07       | drug-aware-cycle-day | Per-drug cycle day, next-dose-due and overdue state   | no                    | Blocked on S-06.                                          |
| S-08       | taper-multi-drug     | Tapering schedule on the correct dose ladder per drug | no                    | Blocked on S-06.                                          |
| S-09       | cycle-day-meal-plan  | Meal plan that varies with the cycle day              | no                    | Blocked on S-07 and on the undefined cycle-day meal rule. |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **What is the cycle-day meal rule — which meals or properties apply on which days after the injection, and does it differ per drug (FR-006, FR-004)?** — Owner: user, possibly a dietitian. Block: S-09.
2. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it?** — Owner: user. Block: no (S-08 ships behind a disclaimer).
3. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide.

(PRD Open Question #1 — per-drug dosing-cycle schedules — is resolved by the 2026-10-05 prescribing-information check recorded in the M-2 charter: all three drugs are weekly; only the dose ladders and the missed-dose window differ. Wegovy's figures still need primary-source re-verification.)

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under `main_goal: speed` and the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due.
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #3).

## Milestone History

- **M-1: First usable dose-to-meal-plan flow** (`first-dose-to-mealplan-flow`) — closed 2026-10-05. A user can log a dose and immediately see a cycle-day-matched meal plan with a nausea toggle, backed by profile inputs and account deletion; the tapering schedule shipped with an unconfirmed placeholder rule.
- **M-2: All three GLP-1 drugs supported end to end** (`all-three-drugs-supported`) — closed 2026-10-05. Ozempic, Mounjaro and Wegovy can be logged; cycle day, next-dose-due and overdue/missed state follow a per-drug rule table; /taper uses the per-drug dose ladder; the meal plan varies by cycle phase (placeholder rule, needs dietitian review).

## Done

- **F-01: (foundation) minimal `profiles` extension (weight, goal weight, exclusions) with RLS** — Archived 2026-09-24 → `context/archive/2026-09-24-profile-domain-foundation/`. Lesson: —.
- **S-01: set their weight (and optional goal weight) in profile** — Archived 2026-09-24 → `context/archive/2026-09-24-profile-weight-goal/`. Lesson: —.
- **S-02: set basic dietary exclusions in profile** — Archived 2026-09-28 → `context/archive/2026-09-27-profile-dietary-exclusions/`. Lesson: —.
- **S-03: log a dose and immediately see today's cycle-day-matched meal plan, with a nausea toggle** — Archived 2026-09-28 → `context/archive/2026-09-28-first-dose-to-mealplan/`. Lesson: —.
- **S-05: permanently delete their account and all associated data** — Archived 2026-10-05 → `context/archive/2026-09-28-account-and-data-deletion/`. Lesson: —.
- **S-04: view a suggested tapering (dose step-down) schedule** — Archived 2026-10-05 → `context/archive/2026-10-05-therapy-exit-tapering-plan/`. Lesson: —.
- **S-06: log a dose with Ozempic, Mounjaro or Wegovy** — Archived 2026-10-05 → `context/archive/2026-10-05-multi-drug-dose-log/`. Lesson: F3 — keep SQL check constraint and TS allowed-value list in sync (`context/foundation/lessons.md`).
- **S-07: see a cycle day, next-dose-due and overdue state computed from a per-drug rule table, never wrapping to a fake day 1** — Archived 2026-10-05 → `context/archive/2026-10-05-drug-aware-cycle-day/`. Lesson: F4 — use `todayInWarsaw`, never `new Date()`, for "today" logic (`context/foundation/lessons.md`).
- **S-08: view the tapering schedule on the correct dose ladder for their drug** — Archived 2026-10-05 → `context/archive/2026-10-05-taper-multi-drug/`. Lesson: —.
- **S-09: get a meal plan that varies with their cycle day** — Archived 2026-10-05 → `context/archive/2026-10-06-cycle-day-meal-plan/`. Lesson: —. Note: the per-phase meal rule is an unreviewed, non-dietitian-verified placeholder; needs dietitian review.
