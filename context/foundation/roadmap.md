---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-06
prd_version: 1
main_goal: quality
top_blocker: none
milestone_id: privacy-proof
milestone_seq: 4
milestone_status: done
---

# Roadmap: Dozelia

> Derived from the user's M-4 description + auto-researched codebase baseline (carried from M-3 and re-checked against the migrations and the account-deletion route).
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-4: Privacy proof** — Status: done

- **Intent:** Turn the PRD's top guardrail for health data ("one user's data is never visible to another account") and its deletion promise ("delete the account with all associated data") from things the code is believed to do into things an automated test proves on every change.
- **Source materials:** user description (anchors below). Context from `context/foundation/prd.md` (v1): `## Success Criteria` → Guardrails, `## Non-Functional Requirements` (deletion on request), `## Access Control`.
- **Done when:** every S-NN below is `done`.
- **Scope anchors:**
  - MS-01: An automated RLS test proves user A cannot read user B's doses, profiles or tapering data.
  - MS-02: Confirm the account-deletion cascade covers every table, including any new S-04 table.
  - MS-03: This is the guardrail that matters most for health data, so the proof runs automatically and a failure blocks the change.
- **Starting point (checked 2026-10-06):** two tables hold per-user data, `profiles` and `doses`, both with row-level security on and a cascade from `auth.users`; `meals` is shared reference data with no user column. Tapering (S-04) has no table of its own: the schedule is a static per-drug ladder (`src/lib/services/taper.ts`) plus the user's own doses, so there is no new S-04 table to cover — MS-01 and MS-02 reach tapering through `doses`. Account deletion is one call to the admin API's `deleteUser`; nothing tests it, and no test exercises RLS. CI already starts a local Supabase for the smoke test.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated tool linking a dose journal to therapy-aware meal planning. The product stores doses, weight and a yes/no setting about a doctor's advice, which is health data, so isolation between accounts and complete deletion are promises the product cannot afford to break.

## North star

**S-14: User's doses and profile are provably unreadable by other accounts** — it is the slice that proves the guardrail the PRD ranks above everything else for this product; the deletion proof reuses its two-account setup.

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core of the milestone, placed as early as its Prerequisites allow because everything else only matters if it works.

## At a glance

| ID   | Change ID                      | Outcome (user can …)                                                                                                                          | Prerequisites | PRD refs     | Status |
| ---- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------ | ------ |
| S-14 | rls-isolation-proof            | rely on no other account being able to read or change their doses or profile, checked by an automated test on every change                    | —             | MS-01, MS-03 | done   |
| S-15 | account-deletion-cascade-proof | rely on account deletion removing their data from every table that holds user data, checked by an automated test that also catches new tables | S-14          | MS-02, MS-03 | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                         | Chain           | Note                                                                                                           |
| ------ | ----------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------- |
| A      | Privacy proof for health data | `S-14` → `S-15` | Carries the north star `S-14`; sequenced for quality, so isolation is proven before deletion reuses its setup. |

## Baseline

What's already in place in the codebase as of `2026-10-06` (carried from M-3, re-checked against the migrations, the account-deletion route and the CI workflow).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind and shadcn/ui; dashboard, profile and tapering pages.
- **Backend / API:** present — Astro API routes with zod validation; account deletion in `src/pages/api/account/delete.ts` calls the admin API with the service-role key.
- **Data:** present — Supabase Postgres with RLS on `profiles` and `doses` (own-row policies, cascade from `auth.users`) and on `meals` (shared reference data, read by any signed-in user). No tapering table.
- **Auth:** present — Supabase SSR auth, protected routes in middleware.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`); CI runs lint, unit tests, type check, build and a smoke test against a local Supabase.
- **Observability:** partial — platform request logs only.
- **Tests:** partial — Vitest unit tests for pure logic in `src/lib/`; the smoke test covers sign-up, sign-in and sign-out; nothing tests RLS or deletion against a database.

## Foundations

(None. The two-account test setup is introduced inside S-14, the first slice that needs it.)

## Slices

### S-14: User's doses and profile are provably unreadable by other accounts

- **Outcome:** user can rely on no other account being able to read or change their doses or profile, because an automated test with two real accounts proves it on every change.
- **Change ID:** `rls-isolation-proof`
- **PRD refs:** MS-01, MS-03
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Tapering has no table, so "user A can't read user B's tapering data" can only be proven through `doses` (the schedule is static and the only per-user input is the user's own doses). Recorded as the reading of MS-01; the test says so in its own output so nobody assumes a tapering table is covered. — Owner: user (to confirm). Block: no.
- **Risk:** A test that signs in as two users must run against a real database with RLS on, not a mock, or it proves nothing; it also has to include a case that must fail (a deliberately open policy) so a silently skipped test cannot pass for a green one.
- **Status:** done

### S-15: Account deletion provably removes the user's data from every table

- **Outcome:** user can rely on account deletion removing their data from every table that holds user data, because an automated test deletes an account and checks the database, and fails when a new table with a user column has no cascade.
- **Change ID:** `account-deletion-cascade-proof`
- **PRD refs:** MS-02, MS-03
- **Prerequisites:** S-14
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** A hard-coded list of tables goes stale the first time someone adds one, which is exactly the case the milestone is about; the table list must come from the database catalog so a new user-linked table without a cascade fails the test. The test must also check the other account's rows survive.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID                      | Suggested issue title                                                | Ready for `/10x-plan` | Notes                                                                           |
| ---------- | ------------------------------ | -------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------- |
| S-14       | rls-isolation-proof            | Automated two-account RLS test for doses and profiles, run in CI     | yes                   | Run `/10x-plan rls-isolation-proof`                                             |
| S-15       | account-deletion-cascade-proof | Automated test that deleting an account cascades to every user table | no                    | Needs S-14's two-account setup; then `/10x-plan account-deletion-cascade-proof` |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **Tapering (S-04) has no table of its own, so there is no "new S-04 table" for the deletion cascade to cover — confirm that reading of MS-01 and MS-02, or say if you expect a tapering table in a later change.** — Owner: user. Block: no (S-14 and S-15 both assume it and say so in the test output).
2. **The migration for the doctor-advised protein setting (`20261006120000_add_doctor_advised_different_protein`) is not yet applied to production; the proof runs against a local database, so production could differ from what is tested.** — Owner: user. Block: no.
3. **The per-phase meal rule shipped in M-2 (S-09) is an unreviewed placeholder: should a dietitian review become its own slice?** — Owner: user. Block: no. (Not sliced because none of the M-4 scope anchors name it.)
4. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it? The Wegovy dose ladder in the tapering schedule is also still unverified against the primary label.** — Owner: user. Block: no (the schedule ships behind a disclaimer).
5. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide. (If an admin role is ever built, it must be added to the isolation test.)
6. **A privacy notice and any data-protection assessment for the health data the app stores still need human legal review.** — Owner: user. Block: no.

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due.
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #5).
- **Testing RLS or deletion against the production database** — Why parked: not in the M-4 anchors; the proof runs against a local database in CI (Open Roadmap Question #2).

## Milestone History

- **M-1: First usable dose-to-meal-plan flow** (`first-dose-to-mealplan-flow`) — closed 2026-10-05. A user can log a dose and immediately see a cycle-day-matched meal plan with a nausea toggle, backed by profile inputs and account deletion; the tapering schedule shipped with an unconfirmed placeholder rule.
- **M-2: All three GLP-1 drugs supported end to end** (`all-three-drugs-supported`) — closed 2026-10-05. Ozempic, Mounjaro and Wegovy can be logged; cycle day, next-dose-due and overdue/missed state follow a per-drug rule table; /taper uses the per-drug dose ladder; the meal plan varies by cycle phase (placeholder rule, needs dietitian review).
- **M-3: Sourced and safety-framed meal plan** (`sourced-safe-meal-plan`) — closed 2026-10-06. The protein target shows its rule (1.2 g/kg) and sources, the meal plan says it does not replace a dietitian or doctor, the target is withheld below 50 kg and never exceeds 2.0 g/kg, and a user can hide it on their doctor's advice. The rule and thresholds come from published sources and orchestrator decisions and are not clinician-reviewed.
- **M-4: Privacy proof** (`privacy-proof`) — closed 2026-10-06. Two automated database tests now run in CI: user B provably cannot read or change user A's doses or profile (with canary policies proving the test can fail), and deleting an account removes its rows from every user table, with the table list taken from the database catalog so a new user table without a cascade fails the build. The smoke test also deletes its own account through the real route. Tapering has no table of its own and is covered through `doses`; the CI run on the PR and making the `smoke` job a required check on master still need a human.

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
- **S-11: see, in every state of the meal plan, a notice that it is informational only and does not replace a dietitian or doctor** — Archived 2026-10-06 → `context/archive/2026-10-06-meal-plan-dietitian-notice/`. Lesson: —. Note: manual rows 1.7 (empty-list state) and 1.9 (visual fit) still need a human check.
- **S-10: see their daily protein target together with the rule behind it and a source for that rule** — Archived 2026-10-06 → `context/archive/2026-10-06-protein-rule-sourced/`. Lesson: pin required clinical disclaimer wording with an automated check (`context/foundation/lessons.md`). Note: manual row 2.8 (phone-width layout, links open in a new tab) still needs a human check; the rule is from published sources and not dietitian-reviewed.
- **S-12: see a capped target, or a "talk to your doctor or dietitian" message, instead of an unguarded number when their weight or target is in an edge case** — Archived 2026-10-06 → `context/archive/2026-10-06-protein-target-guard/`. Lesson: —. Note: below 50 kg the app shows no goal or meal list; the 50 kg line and the 2.0 g/kg bound are orchestrator decisions from published sources, not clinician-reviewed. Manual rows 2.7 and 2.8 (browser checks) still need a human.
- **S-13: tell the app they have a condition such as kidney disease and get no protein target, with a pointer to their doctor** — Archived 2026-10-06 → `context/archive/2026-10-06-health-condition-opt-out/`. Lesson: —. Note: a single consent-based yes/no setting (no diagnosis); its migration (`20261006120000_add_doctor_advised_different_protein`) is NOT yet applied to production; a privacy notice and any data-protection assessment need human legal review; manual rows 3.11 and 3.12 (browser checks) still need a human.
- **S-14: user can rely on no other account being able to read or change their doses or profile, because an automated test with two real accounts proves it on every change** — Archived 2026-10-06 → `context/archive/2026-10-06-rls-isolation-proof/`. Lesson: —. Note: manual row 2.3 (CI run on the PR shows the `test:db` step green) still needs a human; making the `smoke` job a required check on master is outside the repo.
- **S-15: user can rely on account deletion removing their data from every table that holds user data, because an automated test deletes an account and checks the database, and fails when a new table with a user column has no cascade** — Archived 2026-10-06 → `context/archive/2026-10-06-account-deletion-cascade-proof/`. Lesson: make CI steps install or pin every tool they call (`context/foundation/lessons.md`). Note: manual row 2.5 (CI `smoke` job green on the PR, incl. `test:db`, the smoke deletion steps and the empty-database step) still needs a human; rows 2.2 and 2.3 (local smoke run, database 0|0|0) were run by the user, not an agent.
