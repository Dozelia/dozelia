---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-11
prd_version: 1
main_goal: quality
top_blocker: decisions
milestone_id: ui-redesign
milestone_seq: 6
milestone_status: done
---

# Roadmap: Dozelia

> Derived from the user's M-6 description and the UI lesson they named + auto-researched codebase baseline (carried from M-5 and re-checked against the views, the shared components and the style file).
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-6: UI redesign** — Status: done

- **Intent:** Replace the generic look the app has today with a designed one: first make the repo's styles usable as a design contract, then design the new UI in Claude Design, then build that design into the application. The user approves the design before any redesign code is written.
- **Source materials:** user description (anchors below) and the lesson file `/Users/lukaszgolojuch/Downloads/praca-nad-interfejsem-graficznym-aplikacji-ui.md` (outside the repo; its rules are recorded in the anchors). No PRD requirement changes; the PRD does not mention visual design.
- **Done when:** every S-NN below is `done`.
- **Human gate:** S-22 ends with the user approving a prototype in Claude Design, which is a paid-plan beta product used in the browser. An agent cannot approve it, so an autonomous run stops there and resumes after approval.
- **Scope anchors** (user description, verbatim: "Can we use Claude Design? … I want to design new UI then implement it in the application."):
  - MS-01: Design a new UI for Dozelia in Claude Design: import the design system from the repo (via `/design-sync` in Claude Code) and produce an interactive prototype.
  - MS-02: Implement the approved design in the application.
  - MS-03: Before the design sync, bring the repo's styles into a usable contract — colours come from shared tokens and views use shared components — starting with the dashboard, the screen used most (lesson: the quality of the import depends on the repo's styles).
  - MS-04: Every redesigned screen handles the seven interactive states: default, hover, focus, disabled, error, empty and loading (lesson's definition of done).
  - MS-05: Keep the contract for later sessions: a short UI rule in the agent instructions file and a scan that finds hard-coded colours (lesson).
- **Starting point (checked 2026-10-11):** the style file has a full set of tokens for light and dark, but they are shadcn's factory neutral palette (no colour), and only the button and checkbox exist as shared components (plus a badge for library logos). 122 hard-coded colour classes (purple, blue, slate, red and so on) sit in 16 files; the dashboard alone has 33 in 307 lines and uses none of the tokens, and the home page is a purple "cosmic" gradient with stars. No visual-regression tests exist. The agent instructions file has a block between `10x-cli` markers that the course tool overwrites, so a UI rule must go outside it.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated Polish-language tool linking a dose journal to therapy-aware meal planning. The product is used daily, often on a phone, by people who feel unwell, so a clear, calm and consistent interface is part of how well it serves them.

## North star

**S-21: Dashboard drawn only from design tokens and shared components** — it turns the style file into a contract that both Claude Design and later agent sessions can follow, which is what the rest of the milestone depends on.

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core of the milestone, placed as early as its Prerequisites allow because everything else only matters if it works.

## At a glance

| ID   | Change ID                  | Outcome (user can …)                                                                                                                                          | Prerequisites | PRD refs     | Status |
| ---- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------------ | ------ |
| S-21 | dashboard-token-contract   | use a dashboard drawn only from design tokens and shared components, with a scan showing no hard-coded colours left on it                                     | —             | MS-03, MS-05 | done   |
| S-22 | claude-design-prototype    | review and approve an interactive prototype of the new dashboard and every other in-app and entry screen, made in Claude Design from the repo's design system | S-21          | MS-01        | done   |
| S-23 | dashboard-redesign         | use the dashboard in its new, approved design, with all seven interactive states handled                                                                      | S-22          | MS-02, MS-04 | done   |
| S-24 | redesign-entry-screens     | sign in, sign up, confirm their email and see the home page in the new design                                                                                 | S-23          | MS-02, MS-04 | done   |
| S-25 | redesign-profile-and-taper | edit their profile, delete their account and read the tapering plan in the new design                                                                         | S-23          | MS-02, MS-04 | done   |
| S-26 | ui-literal-gate            | rely on the app staying consistent, because a scan over every screen fails the build when a hard-coded colour is added                                        | S-24, S-25    | MS-05        | done   |

**Parallel waves** (slices whose Prerequisites are all met run together):

- Wave 1: S-21.
- Wave 2: S-22 — human gate: the user approves the prototype.
- Wave 3: S-23.
- Wave 4: S-24, S-25 — independent screens, run together.
- Wave 5: S-26.

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                          | Chain                                      | Note                                                                                          |
| ------ | ------------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| A      | Contract, design, first screen | `S-21` → `S-22` → `S-23` → `S-24` → `S-26` | Carries the north star `S-21`; sequenced for quality, so nothing is designed on a messy base. |
| B      | Remaining in-app screens       | `S-25`                                     | Joins Stream A at `S-23`; `S-26` waits for it too.                                            |

## Baseline

What's already in place in the codebase as of `2026-10-11` (carried from M-5, re-checked against the views, the shared components and the style file).
Nothing below needs re-scaffolding.

- **Frontend:** partial — Astro SSR with React islands, Tailwind 4 and shadcn/ui; tokens exist for light and dark but are the neutral factory palette; only `button.tsx` and `checkbox.tsx` are shared components; 122 hard-coded colour classes in 16 files, the dashboard (33) and home page (11) the largest.
- **Backend / API:** present — Astro API routes with zod validation; error codes mapped to Polish text from one catalogue.
- **Data:** present — Supabase Postgres with RLS, tested in CI; no change needed for this milestone.
- **Auth:** present — Supabase SSR auth, protected routes in middleware.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`); CI runs lint, unit tests, type check, build, database tests and a smoke test against a local Supabase.
- **Observability:** partial — platform request logs only.
- **Tests:** partial — unit tests for pure logic, a database test suite and a smoke test; no screenshot or visual tests, so the visual gate is human review.

## Foundations

(None. The token and component work is introduced inside S-21, the first slice that needs it, so it is exercised through a real screen.)

## Slices

### S-21: Dashboard drawn only from design tokens and shared components

- **Outcome:** user can use a dashboard drawn only from design tokens and shared components, because the colours come from the style file, the missing shared components are added, and a scan shows no hard-coded colours left on that screen.
- **Change ID:** `dashboard-token-contract`
- **PRD refs:** MS-03, MS-05
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Which shared components does the dashboard need beyond the button and checkbox (for example card, badge, input, alert)? Answered by the slice's own audit; added from the shadcn registry, not hand-written. — Owner: TBD. Block: no.
  - The functional colours (error, warning, success) are missing as tokens; the contract adds them with their text colours. The values are placeholders until the design in S-22. — Owner: TBD. Block: no.
- **Risk:** The dashboard shows the protein target and medical notices; the rewiring must not change what is shown or its meaning (the pinned disclaimer wording is checked by tests). Appearance should stay close to today's, since the real look comes from the design in S-22.
- **Status:** done

### S-22: Review and approve a prototype of the new UI in Claude Design

- **Outcome:** user can review and approve an interactive prototype of the new dashboard and shared header, and of the tapering plan, profile, sign-in, sign-up, confirm-email and home screens, made in Claude Design from the repo's design system, before any redesign code is written.
- **Change ID:** `claude-design-prototype`
- **PRD refs:** MS-01
- **Prerequisites:** S-21
- **Parallel with:** —
- **Blockers:** — (Claude Design is a beta product in the paid Anthropic plans; the user confirmed on 2026-10-11 that their plan includes it.)
- **Unknowns:**
  - Resolved 2026-10-11: the user's plan includes Claude Design. — Owner: user. Block: no.
  - Resolved 2026-10-11: the user's visual direction ("sea teal on warm paper") is saved in `context/foundation/design-brief.md`; the prompt for the other screens is `context/foundation/design-brief-screens.md`. — Owner: user. Block: no.
  - Resolved 2026-10-11: scope widened by the user to all screens: dashboard and shared header first, then the tapering plan, profile, sign-in, sign-up, confirm-email and home page (with the account-deleted notice), designed in the same Claude Design project so they share one token set. S-23 to S-25 still build them slice by slice. — Owner: user. Block: no.
  - The tapering screen has three names in the app ("Plan zakończenia terapii", "Plan wyjścia z terapii") and the user used a third ("Plan zmniejszania dawki"). Existing wording is kept; the user picks one name for S-25 if a rename is wanted. — Owner: user. Block: no.
- **Risk:** The import is only as good as the repo's styles, which is why S-21 comes first. The slice ends with a human approval that no agent can give; the approved design for every screen, with the exact token values and screenshots, must be saved in the repo, because a design that lives only in the chat or in Claude Design cannot be built from later.
- **Status:** done

### S-23: Dashboard in its new, approved design

- **Outcome:** user can use the dashboard in its new, approved design, with the default, hover, focus, disabled, error, empty and loading states all handled.
- **Change ID:** `dashboard-redesign`
- **PRD refs:** MS-02, MS-04
- **Prerequisites:** S-22
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - The approved design's colours replace the placeholder token values from S-21; they must be mapped onto the existing token names instead of adding new ones per screen. — Owner: TBD. Block: no.
- **Risk:** The dashboard carries the safety notices and the protein target; the redesign must keep every notice visible in every state (empty list, nausea on, target withheld, loading). Contrast has to hold in both light and dark.
- **Status:** done

### S-24: Entry screens in the new design

- **Outcome:** user can sign in, sign up, confirm their email and see the home page in the new design, in all seven interactive states.
- **Change ID:** `redesign-entry-screens`
- **PRD refs:** MS-02, MS-04
- **Prerequisites:** S-23
- **Parallel with:** S-25
- **Blockers:** —
- **Unknowns:**
  - Resolved 2026-10-11: the user chose to keep the home page in this slice, although the lesson treats a landing page as a separate change with its own goal. — Owner: user. Block: no.
- **Risk:** The sign-in and sign-up forms show Polish server errors from one catalogue and keep their wording pinned by tests; the redesign must keep both the messages and the way they are tied to the fields.
- **Status:** done

### S-25: Profile, account deletion and tapering plan in the new design

- **Outcome:** user can edit their profile, delete their account and read the tapering plan in the new design, in all seven interactive states.
- **Change ID:** `redesign-profile-and-taper`
- **PRD refs:** MS-02, MS-04
- **Prerequisites:** S-23
- **Parallel with:** S-24
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Account deletion is irreversible, so its confirmation must stay unmistakable in the new look; the tapering plan carries a medical disclaimer that must stay prominent and unchanged in wording.
- **Status:** done

### S-26: A scan over every screen fails the build on hard-coded colours

- **Outcome:** user can rely on the app staying consistent, because a scan over every screen and component fails the build when a hard-coded colour is added.
- **Change ID:** `ui-literal-gate`
- **PRD refs:** MS-05
- **Prerequisites:** S-24, S-25
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Are any literal colours legitimate (for example the logo, or colours inside a design asset)? The scan needs an explicit allow-list with a reason per entry. — Owner: TBD. Block: no.
- **Risk:** A scan that is too strict gets disabled and one that is too loose catches nothing; it must start from the dashboard's scoped scan in S-21 and widen only after every screen is clean, with before and after counts recorded.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID                  | Suggested issue title                                        | Ready for `/10x-plan` | Notes                                                                 |
| ---------- | -------------------------- | ------------------------------------------------------------ | --------------------- | --------------------------------------------------------------------- |
| S-21       | dashboard-token-contract   | Put the dashboard on design tokens and shared components     | yes                   | Run `/10x-plan dashboard-token-contract`                              |
| S-22       | claude-design-prototype    | Design the new UI in Claude Design and approve the prototype | no                    | Needs S-21 (done) and the saved briefs; human approval ends the slice |
| S-23       | dashboard-redesign         | Build the approved dashboard design with all states          | no                    | Needs S-22's approved design                                          |
| S-24       | redesign-entry-screens     | Redesign sign-in, sign-up, confirm-email and the home page   | no                    | Needs S-23                                                            |
| S-25       | redesign-profile-and-taper | Redesign profile, account deletion and the tapering plan     | no                    | Needs S-23                                                            |
| S-26       | ui-literal-gate            | Fail the build on hard-coded colours across all screens      | no                    | Needs S-24 and S-25                                                   |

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
