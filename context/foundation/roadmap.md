---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-12
prd_version: 1
main_goal: quality
top_blocker: time
milestone_id: dose-history
milestone_seq: 8
milestone_status: done
---

# Roadmap: Dozelia

> Derived from the user's M-8 description (anchors below), Open Roadmap Question 11 and the PRD's guardrail on correcting dose entries + an auto-researched codebase baseline (carried from M-7 and re-checked against the dose routes, the latest-dose query, the dashboard and the dose table's access rules).
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-8: Dose history** — Status: done

- **Intent:** Make every saved dose reachable, not only the latest one: show the user their dose history and let them correct or delete an older dose, with the cycle day, next-dose-due and the meal plan staying right whichever dose is the latest afterwards. This finishes the PRD guardrail that a wrong or duplicate dose entry can be corrected without a lasting mismatch between the therapy cycle day and the meal plan; M-7 delivered it only for the latest dose.
- **Source materials:** user description (anchors below), Open Roadmap Question 11, and the PRD guardrail in `context/foundation/prd.md` (v1, `## Success Criteria` → Guardrails). No PRD requirement changes.
- **Done when:** every S-NN below is `done`.
- **Scope anchors** (user description, verbatim: "Dose history and editing older doses (Open Roadmap Question 11): add a dose history view on the dashboard so a user can see and correct older doses, not only the latest one. Cycle day, next-dose-due and the meal plan keep deriving from the latest dose, so editing or deleting an older dose must not leave them wrong."):
  - MS-01: Show the user's saved doses as a history on the dashboard, so an older dose can be seen.
  - MS-02: Let the user edit an older dose, with the cycle day, next-dose-due and meal plan still derived from the latest dose.
  - MS-03: Let the user delete an older dose, with the cycle day, next-dose-due and meal plan still derived from the latest dose.
- **Starting point (checked 2026-10-12):** the dashboard loads only the latest dose (`limit(1)`) and shows one edit form and one delete button for it. The update route refuses any dose that is not the latest (`latest?.id !== doseId`); the delete route already accepts any dose id of the signed-in owner. The dose table has select, insert, update and delete rules for the owner, and a trigger refuses a second dose with the same drug and date on insert and on update. The cycle day, next-dose-due and the meal plan are all computed from the latest dose.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated Polish-language tool linking a dose journal to therapy-aware meal planning. The dose they log sets their cycle day and today's meal plan, so a mistaken or doubled entry quietly gives wrong guidance until it is fixed, and a wrong entry that is not the latest cannot be reached today.

## North star

**S-30: Edit any saved dose** — it is the capability that closes Open Roadmap Question 11 and proves the PRD guardrail holds for older doses too (an older entry can be corrected, and the cycle day and meal plan follow whenever the correction changes which dose is the latest).

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core of the milestone, placed as early as its Prerequisites allow because everything else only matters if it works. S-30 comes after S-29 only because an older dose has to be visible before it can be edited.

## At a glance

| ID   | Change ID         | Outcome (user can …)                                                                                                                   | Prerequisites | PRD refs              | Status |
| ---- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------- | --------------------- | ------ |
| S-29 | dose-history-view | see their saved doses as a list on the dashboard, newest first, with the drug and date of each                                         | —             | MS-01, FR-003         | done   |
| S-30 | dose-edit-any     | correct the drug or date of any listed dose, and see the cycle day and meal plan follow the dose that is the latest afterwards         | S-29          | MS-02, FR-003, FR-004 | done   |
| S-31 | dose-delete-any   | delete any listed dose, and see the cycle day and meal plan follow the dose that is the latest afterwards (or the empty state if none) | S-29          | MS-03, FR-003, FR-004 | done   |

**Parallel waves** (slices whose Prerequisites are all met run together):

- Wave 1: S-29.
- Wave 2: S-30 and S-31 (they do not depend on each other).

S-30 and S-31 both change the history list component and the dashboard page, so the orchestrator should serialize them if their accepted plans edit the same file.

## Baseline

What's already in place in the codebase as of `2026-10-12` (carried from M-7, re-checked against the dose routes, the latest-dose query and the dashboard).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind 4 and shadcn/ui; the dose form is a shared component; the dashboard has one edit toggle and one delete button for the latest dose.
- **Backend / API:** present — Astro API routes with zod validation; create, update and delete routes for doses exist; the update route is restricted to the latest dose; error codes are mapped to Polish text from one catalogue and a scan fails on English strings.
- **Data:** present — Supabase Postgres with RLS; the dose table has owner-only select, insert, update and delete rules and a duplicate-refusing trigger; three database test files run in CI (isolation between two accounts, deletion cascade, update rule).
- **Auth:** present — Supabase SSR auth, protected routes in middleware.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`); CI runs lint, unit tests, type check, build, database tests and a smoke test. Migrations reach production by a human step (several earlier migrations are still not applied there).
- **Observability:** partial — platform request logs only.
- **Tests:** partial — unit tests for pure logic, a database test suite and a smoke test; no end-to-end browser tests.

## Foundations

(None. Every technical element this milestone needs is introduced inside the first slice that uses it: the history query and list in S-29, lifting the latest-only restriction in S-30. No new database rule is expected, because the owner-only update and delete rules already exist.)

## Slices

### S-29: See the dose history

- **Outcome:** user can see their saved doses as a list on the dashboard, newest first, with the drug and date of each, because the dashboard now loads the user's doses and not only the latest one.
- **Change ID:** `dose-history-view`
- **PRD refs:** MS-01, FR-003
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - How many doses does the list show, and is there a "show more"? A user logging weekly has about fifty entries a year; the slice should pick a sensible cap and say so in the plan. — Owner: TBD. Block: no.
  - The history's Polish wording (heading, empty state, row labels) has no approved constants yet; it should be added to the existing copy catalogue and covered by the English-string scan. — Owner: TBD. Block: no.
- **Risk:** The cycle day, next-dose-due and meal plan must keep coming from the latest dose and must not change because the list is shown; the list must show only the signed-in user's doses and keep working when the user has none.
- **Status:** done

### S-30: Edit any saved dose

- **Outcome:** user can correct the drug or the date of any dose in the history, and see the cycle day, next-dose-due and today's meal plan follow the dose that is the latest after the correction, because the update route no longer refuses a dose that is not the latest.
- **Change ID:** `dose-edit-any`
- **PRD refs:** MS-02, FR-003, FR-004
- **Prerequisites:** S-29
- **Parallel with:** S-31
- **Blockers:** —
- **Unknowns:**
  - Should one edit form open per row, or one shared form for the selected row? A UI choice that does not change the rules. — Owner: TBD. Block: no.
- **Risk:** An edit can change which dose is the latest (an older dose moved to a newer date, or the latest moved back), so the cycle day must be proven correct in both directions; the future-date and same-drug-same-date refusals must apply to older doses exactly as to the latest, including an edit onto another existing dose.
- **Status:** done

### S-31: Delete any saved dose

- **Outcome:** user can delete any dose in the history, and see the cycle day, next-dose-due and meal plan follow the dose that is the latest afterwards, or the empty "log your first dose" state when none is left, because the delete control is offered for every row and not only the latest one.
- **Change ID:** `dose-delete-any`
- **PRD refs:** MS-03, FR-003, FR-004
- **Prerequisites:** S-29
- **Parallel with:** S-30
- **Blockers:** —
- **Unknowns:**
  - Does deleting a dose need a confirmation step? Today's delete has none; an older, non-latest dose is easier to hit by mistake in a list. — Owner: TBD. Block: no.
  - Today the delete button shows only when a weight is set (a recorded follow-up); in a history every row needs it regardless of weight. — Owner: TBD. Block: no.
- **Risk:** Deleting the latest dose moves the cycle day back to the previous dose, which can make the user look overdue; that is correct behaviour but must be shown, not hidden, and deleting the last remaining dose must land on the empty state without an error.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID         | Suggested issue title                                   | Ready for `/10x-plan` | Notes                             |
| ---------- | ----------------- | ------------------------------------------------------- | --------------------- | --------------------------------- |
| S-29       | dose-history-view | Show the dose history on the dashboard                  | yes                   | Run `/10x-plan dose-history-view` |
| S-30       | dose-edit-any     | Let the user edit any saved dose, not only the latest   | yes                   | Run `/10x-plan dose-edit-any`     |
| S-31       | dose-delete-any   | Let the user delete any saved dose, not only the latest | yes                   | Run `/10x-plan dose-delete-any`   |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **(Resolved 2026-10-11.)** The user's Anthropic plan includes Claude Design. — Owner: user. Block: no.
2. **(Resolved 2026-10-11.)** The visual direction is saved in `context/foundation/design-brief.md` (dashboard) and `context/foundation/design-brief-screens.md` (other screens). — Owner: user. Block: no.
3. **(Resolved 2026-10-11.)** The home page stays inside S-24. — Owner: user. Block: no.
4. **Tapering (S-04) has no table of its own, so there is no "new S-04 table" for the deletion cascade to cover — confirm that reading, or say if you expect a tapering table in a later change.** — Owner: user. Block: no.
5. **The per-phase meal rule shipped in M-2 (S-09) is an unreviewed placeholder: should a dietitian review become its own slice?** — Owner: user. Block: no.
6. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it? The Wegovy dose ladder is also still unverified against the primary label.** — Owner: user. Block: no (the schedule ships behind a disclaimer).
7. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide. (If an admin role is ever built, it must be added to the isolation test.)
8. **A privacy notice and any data-protection assessment for the health data the app stores still need human legal review.** — Owner: user. Block: no.
9. **Medical and clinical wording (the safety notice, the protein rule's sources, the tapering disclaimer) is Polish today but has not been read by a Polish-speaking clinician.** — Owner: user. Block: no.
10. **Pending human checks from M-5: native-speaker read of the Polish messages and browser checks (S-18 rows 1.3, 2.9, 3.6–3.9), and running `npm run emails:apply` so production sends Polish emails (S-19).** — Owner: user. Block: no.
11. **(Resolved 2026-10-12.)** Yes: M-8 (`dose-history`) adds a dose history and lets the user edit and delete older doses. — Owner: user. Block: no.
12. **Do existing production doses contain duplicates (same user, drug and date), and how should they be handled when the duplicate rule is applied?** — Owner: TBD. Block: no (to settle before the S-27 migration reaches production).

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due. (When it is built, its emails and notifications must be Polish.)
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #7).
- **Testing RLS or deletion against the production database** — Why parked: the proof runs against a local database in CI.
- **Meal-plan latency measurement and tuning (S-16, S-20)** — Why parked: dropped by the user on 2026-10-11; not needed now. The PRD's 1–2 s ceiling stays unmeasured on the deployed Worker; an unfinished plan was discarded, not archived.
- **A performance check in CI against the deployed Worker** — Why parked: depends on the dropped latency measurement.
- **Multi-language support / language switcher** — Why parked: the app is Polish-language; no other languages are planned.
- **Dark-mode redesign beyond keeping both themes legible** — Why parked: not in the M-6 anchors; the tokens already define both themes and each redesigned screen must stay legible in both, but a dedicated dark-mode design pass is a separate change.
- **Figma mock-ups and Figma Code Connect** — Why parked: the user chose Claude Design; the lesson calls Code Connect extra overhead for a small project.
- **Visual-regression (screenshot) tests** — Why parked: not in the M-6 anchors; the visual gate is human review of the prototype and screenshots.

## Milestone History

- **M-1: First usable dose-to-meal-plan flow** (`first-dose-to-mealplan-flow`) — closed 2026-10-05. A user can log a dose and immediately see a cycle-day-matched meal plan with a nausea toggle, backed by profile inputs and account deletion; the tapering schedule shipped with an unconfirmed placeholder rule.
- **M-2: All three GLP-1 drugs supported end to end** (`all-three-drugs-supported`) — closed 2026-10-05. Ozempic, Mounjaro and Wegovy can be logged; cycle day, next-dose-due and overdue/missed state follow a per-drug rule table; /taper uses the per-drug dose ladder; the meal plan varies by cycle phase (placeholder rule, needs dietitian review).
- **M-3: Sourced and safety-framed meal plan** (`sourced-safe-meal-plan`) — closed 2026-10-06. The protein target shows its rule (1.2 g/kg) and sources, the meal plan says it does not replace a dietitian or doctor, the target is withheld below 50 kg and never exceeds 2.0 g/kg, and a user can hide it on their doctor's advice. The rule and thresholds come from published sources and orchestrator decisions and are not clinician-reviewed.
- **M-4: Privacy proof** (`privacy-proof`) — closed 2026-10-06. Two automated database tests now run in CI: user B provably cannot read or change user A's doses or profile (with canary policies proving the test can fail), and deleting an account removes its rows from every user table, with the table list taken from the database catalog so a new user table without a cascade fails the build. The smoke test also deletes its own account through the real route. Tapering has no table of its own and is covered through `doses`; the CI run on the PR and making the `smoke` job a required check on master still need a human.
- **M-5: Polish and performance** (`polish-and-performance`) — closed 2026-10-11. The product now speaks Polish: screens and page titles (S-17, with a scan that fails on new English strings), every error and validation message including sign-in and sign-up (S-18), and the email templates (S-19). Two slices were dropped by the user, not delivered: the latency measurement on the deployed Worker (S-16) and the tuning that depended on it (S-20), so the PRD's 1–2 s meal-plan ceiling is still unmeasured. Production emails stay English until `npm run emails:apply` is run by a human with a Supabase access token.
- **M-6: UI redesign** (`ui-redesign`) — closed 2026-10-11. The app has a designed look instead of the generic one: the styles became a usable contract (S-21, with a scan and an agent rule), the user designed and approved a new UI in Claude Design with its tokens and prototype saved in the repo (S-22), and the dashboard (S-23), the sign-in, sign-up, confirm-email and home screens (S-24) and the profile, account-deletion and tapering screens (S-25) were rebuilt in it, with wording proven unchanged by before/after captures. A build-failing scan now covers every screen and component (S-26). Browser checks for S-21 and S-23 to S-25 (look, hover and focus, dark mode with no flash, the nausea skeleton, the account-deletion confirmation) still need a human; the Claude Design system needs a re-sync after the new tokens landed.
- **M-7: Dose correction** (`dose-correction`) — closed 2026-10-12. A wrong or duplicate dose entry can now be corrected: the database refuses a second dose with the same drug and date and the user sees a Polish message (S-27, a trigger so existing production duplicates are left untouched), and the owner can correct the drug or date of the latest dose with the cycle day and meal plan following (S-28, an owner-only update rule proven by the isolation test with a canary). Only the latest dose is editable; older doses need a dose history. Browser checks and a native-speaker read of the new Polish strings (S-27 rows 2.9–2.10, S-28 rows 2.10–2.11) still need a human, and both migrations (`20261011120000`, `20261012120000`, `20261012130000`) reach production only by a human step, together with a decision on any duplicates already stored there.
- **M-8: Dose history** (`dose-history`) — closed 2026-10-12. Every saved dose is now reachable: the dashboard lists the newest 52 doses (S-29), and the owner can correct (S-30) or delete (S-31, behind a second tap) any listed dose, with the cycle day, next-dose-due and meal plan still derived from whichever dose is the latest. No migration was needed. The live checks for S-31 (smoke run and curl rows) were skipped, so its new smoke steps have never been executed, and browser and native-speaker checks for S-29 to S-31 still need a human.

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
- **S-19: user can receive every email the product sends in Polish, because the email templates are Polish and are applied to the production Supabase project, not only the local one** — Archived 2026-10-07 → `context/archive/2026-10-06-polish-auth-emails/`. Lesson: —. Note: manual rows 1.7 (template renders legibly in a real email client), 2.4 (`npm run emails:apply` against production), 2.5 (`npm run emails:check` against production, record `mailer_autoconfirm`) and 2.6 (a real Polish email from the live project) still need a human with a Supabase access token; until then production still sends English emails.
- **S-17: user can read every screen of the app in Polish, because the page language and titles are Polish and no English copy remains in the pages and components, checked by an automated scan that fails on new English strings** — Archived 2026-10-07 → `context/archive/2026-10-06-polish-screen-copy/`. Lesson: —. Note: manual rows 2.5 and 3.6 (browser checks of the Polish form validation and delete-account flow) and 3.7 (native-speaker review that the translated clinical disclaimers match their previous meaning) still need a human; error text passed through the URL stays English until S-18 lands.
- **S-18: user can get every error and validation message in Polish, including those from sign-in and sign-up, because the API routes send codes, the pages show Polish text from one catalogue, and Supabase's English errors are mapped to Polish with a fallback** — Archived 2026-10-11 → `context/archive/2026-10-06-polish-error-messages/`. Lesson: —. Note: manual rows 1.3, 2.9 and 3.6–3.9 (native-speaker wording read and browser checks) still need a human.
- **S-21: user can use a dashboard drawn only from design tokens and shared components, with a scan showing no hard-coded colours left on it** — Archived 2026-10-11 → `context/archive/2026-10-11-dashboard-token-contract/`. Lesson: —. Note: manual rows 1.6 and 3.10–3.12 (browser checks of the dashboard look, nausea toggle, dose log/delete, home-page info banner) still need a human; the colour token values are placeholders until S-22.
- **S-22: user can review and approve an interactive prototype of the new dashboard and every other in-app and entry screen, made in Claude Design from the repo's design system** — Approved by the user 2026-10-11; design saved to `context/design/ui-redesign/` (tokens in `tokens.md`, binding notes in `README.md`). No change folder: this was a human-gate slice (briefs `context/foundation/design-brief*.md`, design-system import `.design-sync/`). Lesson: —. Note: the prototype's Polish copy for clinical notices differs from the pinned wording; S-23 to S-25 must keep rendering the existing constants. `--warning` is not a text colour in the design, which changes S-21's `text-warning` usage. Font hosting (Source Sans 3) is undecided. No screenshots were exported.
- **S-23: user can use the dashboard in its new, approved design, with the default, hover, focus, disabled, error, empty and loading states all handled** — Archived 2026-10-11 → `context/archive/2026-10-11-dashboard-redesign/`. Lesson: —. Note: manual rows 1.9 and 2.11–2.15 (browser checks: OS light/dark with no flash, fidelity to the prototype at 360 px and desktop, hover and focus, nausea skeleton without layout shift, long meal names, dark-mode warning and info notices) still need a human; the implementer's dark mode did not work until the Opus review fixed the theme script (F1), so rows 1.9 and 2.15 matter most. The new tokens and the self-hosted Source Sans 3 now apply app-wide, so untouched screens changed colour and font before S-24 and S-25. Follow-ups: shared site header (needs approved nav wording), re-run `/design-sync` after S-23 (needs `/design-login` and a fresh `cssEntry` hash), prototype date-error wording has no approved constant.
- **S-25: user can edit their profile, delete their account and read the tapering plan in the new design, in all seven interactive states** — Archived 2026-10-11 → `context/archive/2026-10-11-redesign-profile-and-taper/`. Lesson: —. Note: manual rows 2.11–2.13 and 3.15–3.20 (browser checks of fidelity to the prototype, the disclaimer, focus and hover, client field errors, the saving state, checkbox rows and the account-deletion confirmation in both themes) still need a human; wording was proven byte-identical by a 15-state before/after capture. Follow-ups: the tapering page shows doses with a dot instead of pl-PL decimals (a pre-existing wording-rule violation, to be fixed in a wording change), the copy gate flags English words inside Tailwind class names, and the colour gate does not cover these files until S-26.
- **S-24: user can sign in, sign up, confirm their email and see the home page in the new design, in all seven interactive states** — Archived 2026-10-11 → `context/archive/2026-10-11-redesign-entry-screens/`. Lesson: merge shared variant classes through `cn()` (`context/foundation/lessons.md`). Note: manual rows 2.9–2.12 and 3.16–3.19 (browser checks of fidelity to the prototype, hover and focus, field errors and the loading state, 44 px targets, the OS theme with no light flash, and the missing-config banner) still need a human; wording and form attributes were proven byte-identical by a 15-state before/after capture. S-25 merged first on purpose: until then `/profile` would have been illegible on the old dark page, because it shared the restyled auth field.
- **S-26: user can rely on the app staying consistent, because a scan over every screen and component fails the build when a hard-coded colour is added** — Archived 2026-10-11 → `context/archive/2026-10-11-ui-literal-gate/`. Lesson: —. Note: before the cleanup the scan over all 29 `.astro` and `.tsx` files under `src/` found 4 literals, all in the unused `LibBadge.astro`, now swapped to tokens; the final count is 0 with an empty allow-list (a stale or under-counted entry fails the test), the walk discovers files itself, the warning-as-text guard covers every file, and the unused `bg-cosmic` utility was deleted. No manual checks. Follow-up: `LibBadge.astro` is imported nowhere and could be deleted.
- **S-27: user can be stopped from saving a second dose with the same drug and date, with a clear Polish message instead of a silent double entry** — Archived 2026-10-12 → `context/archive/2026-10-11-dose-duplicate-guard/`. Lesson: —. Note: the rule is a database trigger (not a unique index), so existing production duplicates are left untouched; manual rows 2.9 (browser: submit the dose form twice, the dashboard error alert shows the Polish message) and 2.10 (native speaker confirms "Dawka tego leku z tą datą jest już zapisana.") still need a human. Follow-ups: the migrations `20261011120000` and `20261012120000` are applied to production only by a human step; a human runs the read-only duplicate count from the plan's Migration Notes against production and the product owner decides how to handle any duplicates found (Open Question 12).
- **S-28: user can correct the drug or date of a saved dose, and see the cycle day and meal plan follow the corrected dose** — Archived 2026-10-12 → `context/archive/2026-10-12-dose-edit/`. Lesson: prove each pgTAP guard fails when only its own rule is weakened (`context/foundation/lessons.md`). Note: manual rows 2.10 (browser: the "Popraw tę dawkę" toggle opens a prefilled form, saving shows the success alert, keyboard focus, phone-width layout, and the toggle has no visible open/closed cue) and 2.11 (native Polish speaker confirms "Popraw tę dawkę", "Zapisz zmiany", "Zapisano zmiany w dawce.") still need a human. Only the latest dose is editable (Open Question 11). Follow-ups: the migration `20261012130000_doses_update_own` is applied to production only by a human step; the database could limit edits to drug and date with a column-level grant; the delete button shows only when a weight is set.
- **S-29: user can see their saved doses as a list on the dashboard, newest first, with the drug and date of each** — Archived 2026-10-12 → `context/archive/2026-10-12-dose-history-view/`. Lesson: —. Note: manual rows 1.5 (native speaker reads "Historia dawek", "Nie masz jeszcze zapisanych dawek.", "Pokazujemy 52 najnowsze dawki.") and 2.9 (browser: card position, light/dark, phone width, no horizontal scroll) still need a human. The list shows the newest 52 doses; a failed history query shows the empty state like the page's other reads.
- **S-30: user can correct the drug or date of any dose in the history, and see the cycle day, next-dose-due and meal plan follow the dose that is the latest after the correction** — Archived 2026-10-12 → `context/archive/2026-10-12-dose-edit-any/`. Lesson: —. Note: manual row 2.11 (browser: each history row's "Popraw tę dawkę" toggle opens a prefilled form, saving shows the success alert, keyboard focus, a screen reader announces each row's toggle with drug and date, phone width, light and dark) still needs a human. Rows 2.6–2.10 were verified by curl on a local preview. The "Popraw tę dawkę" toggle in the dose card is kept, so the latest dose can be edited from two places. Follow-ups: `npm run preview` sees Supabase only when `.env` exists before `npm run build` (consider noting it in CLAUDE.md); the `doses_update_own` migration still reaches production only by a human step.
- **S-31: user can delete any dose in the history, and see the cycle day, next-dose-due and meal plan follow the dose that is the latest afterwards, or the empty state when none is left** — Archived 2026-10-12 → `context/archive/2026-10-12-dose-delete-any/`. Lesson: —. Note: the live checks were skipped by the user's decision, so the smoke test's new steps (log two doses, delete the newest, delete the last) were written but NEVER executed, and rows 2.5 (`npm run smoke` against a local preview) and 2.7–2.10 (preview + curl: a delete form and an edit form on every row, deleting the latest moves the cycle card, deleting the last shows the empty state, another account cannot delete the dose) still need a human with local Supabase; rows 1.4 (native speaker reads "Usuń", "Usuń dawkę: …", "Usunięto dawkę.") and 2.11 (browser: both toggles side by side, phone width, light and dark) too. The impl review fixed two warnings (DST-safe smoke dates, a delete confirm button that overflowed at phone width). The per-row delete asks for a second tap; the weight-gated delete button in the meal-plan card is removed, so delete no longer depends on a weight being set.
