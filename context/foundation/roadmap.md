---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-11
prd_version: 1
main_goal: quality
top_blocker: external
milestone_id: polish-and-performance
milestone_seq: 5
milestone_status: open
---

# Roadmap: Dozelia

> Derived from the user's M-5 description + the PRD's performance requirement + auto-researched codebase baseline (carried from M-4 and re-checked against the layout, API routes, Supabase config and wrangler config).
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-5: Polish and performance** — Status: open

- **Intent:** Turn two PRD promises from believed into measured: the meal plan is visible within 1–2 s of saving a dose (measured on the deployed Worker, not locally), and the whole product speaks Polish — every screen string, every error and every email.
- **Source materials:** user description (anchors below). Context from `context/foundation/prd.md` (v1): `## Non-Functional Requirements` (meal plan visible within 1–2 s of saving a dose or marking nausea), `## Vision & Problem Statement` (a Polish-language tool for people in Poland).
- **Done when:** every S-NN below is `done`.
- **Scope anchors** (user description, verbatim: "Polish and performance. The PRD wants the meal plan visible within 1–2 s of saving a dose. Measure it on the deployed Worker. The app is Polish-language, so confirm every string, error and email is Polish."):
  - MS-01: Measure, on the deployed Worker, how long it takes from saving a dose until the meal plan is visible (and the same for marking nausea, which the PRD's requirement also names).
  - MS-02: The meal plan is visible within 1–2 s of saving a dose.
  - MS-03: Every string, error and email the product shows is Polish.
- **Starting point (checked 2026-10-06):** saving a dose is a form post to `src/pages/api/doses.ts` that redirects to `/dashboard`, which renders the meal plan on the server; nothing times that path, and no performance check exists in CI or against the live Worker. Language is mixed: the layout declares `lang="en"`, page titles are English (`Profile`, `Dashboard`, `Therapy exit plan`), validation messages in the API routes are English (`Choose your medication`, `Enter a valid date`, `You must be signed in`), the sign-in and sign-up routes pass Supabase's own English `error.message` to the UI, while `src/lib/config-status.ts` is already Polish. The repo holds no email templates and `supabase/config.toml` leaves them commented out, so every email the product sends is Supabase's English default.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated Polish-language tool linking a dose journal to therapy-aware meal planning. The product's central moment is saving a dose and seeing the day's meal plan at once, so a slow response or a half-English interface breaks the promise for the exact audience it was written for.

## North star

**S-16: Meal plan time after saving a dose is measured on the deployed Worker** — it turns the PRD's 1–2 s requirement from a claim into a number, and every later performance decision depends on it.

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core of the milestone, placed as early as its Prerequisites allow because everything else only matters if it works.

## At a glance

| ID   | Change ID               | Outcome (user can …)                                                                                                               | Prerequisites | PRD refs | Status  |
| ---- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------- | ------- |
| S-16 | meal-plan-latency-proof | rely on the meal plan appearing quickly after saving a dose or marking nausea, because the time is measured on the deployed Worker | —             | MS-01    | dropped |
| S-17 | polish-screen-copy      | read every screen of the app in Polish, with the page language and titles set to match                                             | —             | MS-03    | done    |
| S-18 | polish-error-messages   | get every error and validation message in Polish, including the ones that come from sign-in and sign-up                            | —             | MS-03    | done    |
| S-19 | polish-auth-emails      | receive every email the product sends in Polish                                                                                    | —             | MS-03    | done    |
| S-20 | meal-plan-within-budget | see the meal plan within 1–2 s of saving a dose, with the measurement showing it                                                   | S-16          | MS-02    | dropped |

**Parallel waves** (slices whose Prerequisites are all met run together):

- Wave 1: S-16, S-17, S-18, S-19 — no shared prerequisites.
- Wave 2: S-20 — needs S-16's numbers; may turn out to need no change (see its Unknowns).

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                   | Chain           | Note                                                                                               |
| ------ | ----------------------- | --------------- | -------------------------------------------------------------------------------------------------- |
| A      | Meal plan speed         | `S-16` → `S-20` | Carries the north star `S-16`; sequenced for quality, so the number comes before any optimisation. |
| B      | Polish language, in-app | `S-17`          | Standalone; screen copy only.                                                                      |
| C      | Polish language, errors | `S-18`          | Standalone; touches the API routes and the auth forms' error display.                              |
| D      | Polish language, emails | `S-19`          | Standalone; part of it lives in the hosted Supabase project, outside the repo.                     |

## Baseline

What's already in place in the codebase as of `2026-10-06` (carried from M-4, re-checked against the layout, API routes, Supabase config and wrangler config).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind and shadcn/ui; dashboard, profile and tapering pages. Mixed language: `lang="en"` and English titles, some Polish copy.
- **Backend / API:** present — Astro API routes with zod validation; validation and auth errors are English and are passed to the UI through a redirect query string.
- **Data:** present — Supabase Postgres with RLS on `profiles` and `doses`, and on `meals` (shared reference data).
- **Auth:** present — Supabase SSR auth, protected routes in middleware; sign-in and sign-up pass Supabase's English error text to the UI. Email confirmation is off in the local config.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`, `workers_dev` on); CI runs lint, unit tests, type check, build, database tests and a smoke test against a local Supabase. No CI step touches the deployed Worker.
- **Observability:** partial — Cloudflare platform request logs only (`observability.enabled`); no timing of the save-dose-to-meal-plan path.
- **Tests:** present for isolation and deletion (pgTAP), partial elsewhere — Vitest for pure logic, smoke test for the auth flow; nothing checks language or response time.

## Foundations

(None. A measurement script is introduced inside S-16, the first slice that needs it; the language checks are introduced inside S-17 to S-19.)

## Slices

### S-16: Meal plan time after saving a dose is measured on the deployed Worker

- **Outcome:** user can rely on the meal plan appearing quickly after saving a dose or marking nausea, because a repeatable measurement against the deployed Worker reports the time from the action to the meal plan being visible and compares it with the PRD's 2 s ceiling.
- **Change ID:** `meal-plan-latency-proof`
- **PRD refs:** MS-01
- **Prerequisites:** —
- **Parallel with:** S-17, S-18, S-19
- **Blockers:** A production test account is needed; it holds health data, so it must be created for the run and deleted afterwards through the account-deletion route.
- **Unknowns:**
  - The doctor-advised protein-setting migration (`20261006120000_add_doctor_advised_different_protein`) is not applied to production (Open Roadmap Question #2), so the live dashboard may not render at all until it is — apply it, or confirm the live page works without it. — Owner: user. Block: yes.
  - Does "visible" mean the response arrives or the page paints? Recorded as the time until the meal plan is present in the rendered page after the redirect; the script says so in its own output. — Owner: user (to confirm). Block: no.
  - Is the nausea toggle a server round trip? If so it is measured the same way; if it is client-only the script records it as such. — Owner: TBD. Block: no.
- **Risk:** One run on one connection proves little: the measurement needs several repetitions, a cold-start case and a median plus worst-case figure, and it must say plainly what it timed so nobody reads a server time as what the user feels.
- **Status:** dropped — 2026-10-11, by the user's decision (not needed now)

### S-17: Every screen of the app is in Polish

- **Outcome:** user can read every screen of the app in Polish, because the page language and titles are Polish and no English copy remains in the pages and components, checked by an automated scan that fails on new English strings.
- **Change ID:** `polish-screen-copy`
- **PRD refs:** MS-03
- **Prerequisites:** —
- **Parallel with:** S-16, S-18, S-19
- **Blockers:** —
- **Unknowns:**
  - Drug names, units and clinical terms (for example Ozempic, g/kg) stay as they are; the scan needs an allow-list for them. — Owner: user (to confirm). Block: no.
- **Risk:** A one-off translation pass goes stale on the next English string anyone adds; the automated check is what makes "confirm every string" last, but a naive scan will flag proper names, so the allow-list has to be explicit and short.
- **Status:** done

### S-18: Every error and validation message is in Polish

- **Outcome:** user can get every error and validation message in Polish, including those from sign-in and sign-up, because the API routes use Polish text and Supabase's own English errors are mapped to Polish messages with a Polish fallback for any unmapped one.
- **Change ID:** `polish-error-messages`
- **PRD refs:** MS-03
- **Prerequisites:** —
- **Parallel with:** S-16, S-17, S-19
- **Blockers:** —
- **Unknowns:**
  - The set of Supabase auth errors a user can realistically hit (wrong credentials, existing email, weak password, rate limit) has to come from the running service, not guesswork. — Owner: TBD. Block: no.
- **Risk:** Passing `error.message` through is how English leaks in; any error that is neither mapped nor caught by the fallback would still show English, so the fallback must be the default path and a test must prove it.
- **Status:** done

### S-19: Every email the product sends is in Polish

- **Outcome:** user can receive every email the product sends in Polish, because the email templates (confirmation, password reset and any other the project sends) are Polish and are applied to the production Supabase project, not only the local one.
- **Change ID:** `polish-auth-emails`
- **PRD refs:** MS-03
- **Prerequisites:** —
- **Parallel with:** S-16, S-17, S-18
- **Blockers:** Template and sender settings on the hosted Supabase project are changed in its dashboard, outside the repo, so a human has to apply them or confirm they were applied.
- **Unknowns:**
  - Which emails does the live project actually send? Email confirmation is off in the local config; production may differ. — Owner: user. Block: no.
- **Risk:** Templates in the repo only affect the local Supabase; without the production step the repo looks Polish while real users still get English. The slice is not done until a real email from the live project has been seen in Polish.
- **Status:** done

### S-20: Meal plan appears within 1–2 s of saving a dose

- **Outcome:** user can see the meal plan within 1–2 s of saving a dose, because the path measured in S-16 is brought under the PRD's ceiling and the measurement shows it.
- **Change ID:** `meal-plan-within-budget`
- **PRD refs:** MS-02
- **Prerequisites:** S-16
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Is S-16's measured time already under 2 s? If so this slice closes with the measurement as its evidence and no code change; if not, the fix is chosen from where the time goes. — Owner: user (after S-16). Block: yes.
- **Risk:** Optimising before measuring would tune the wrong step; the slice is held until S-16's figures exist, and it must re-run the same measurement afterwards so the improvement is a number, not a belief.
- **Status:** dropped — 2026-10-11, by the user's decision (not needed now) ; depended on S-16

## Backlog Handoff

| Roadmap ID | Change ID               | Suggested issue title                                                    | Ready for `/10x-plan` | Notes                                                             |
| ---------- | ----------------------- | ------------------------------------------------------------------------ | --------------------- | ----------------------------------------------------------------- |
| S-16       | meal-plan-latency-proof | Measure save-dose to meal-plan time on the deployed Worker               | no                    | Needs the production migration applied or confirmed (Unknown 1)   |
| S-17       | polish-screen-copy      | Translate all screen copy to Polish, set page language, add a scan check | yes                   | Run `/10x-plan polish-screen-copy`                                |
| S-18       | polish-error-messages   | Polish validation and auth error messages, with a Polish fallback        | yes                   | Run `/10x-plan polish-error-messages`                             |
| S-19       | polish-auth-emails      | Polish email templates, applied to the production Supabase project       | yes                   | Run `/10x-plan polish-auth-emails`; production step needs a human |
| S-20       | meal-plan-within-budget | Bring save-dose to meal-plan under 2 s, shown by the S-16 measurement    | no                    | Needs S-16's numbers; may close with no change                    |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **Tapering (S-04) has no table of its own, so there is no "new S-04 table" for the deletion cascade to cover — confirm that reading of MS-01 and MS-02 of M-4, or say if you expect a tapering table in a later change.** — Owner: user. Block: no.
2. **The migration for the doctor-advised protein setting (`20261006120000_add_doctor_advised_different_protein`) is not yet applied to production; the proof runs against a local database, so production could differ from what is tested.** — Owner: user. Block: S-16 (the live dashboard may not render without it).
3. **The per-phase meal rule shipped in M-2 (S-09) is an unreviewed placeholder: should a dietitian review become its own slice?** — Owner: user. Block: no.
4. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it? The Wegovy dose ladder in the tapering schedule is also still unverified against the primary label.** — Owner: user. Block: no (the schedule ships behind a disclaimer).
5. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide. (If an admin role is ever built, it must be added to the isolation test.)
6. **A privacy notice and any data-protection assessment for the health data the app stores still need human legal review.** — Owner: user. Block: no.
7. **Medical and clinical wording (the safety notice, the protein rule's sources, the tapering disclaimer) is Polish today but has not been read by a Polish-speaking clinician; S-17 checks that it is Polish, not that it is correct.** — Owner: user. Block: no.

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due. (When it is built, its emails and notifications must be Polish.)
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #5).
- **Testing RLS or deletion against the production database** — Why parked: not in the M-5 anchors; the proof runs against a local database in CI.
- **A performance check in CI against the deployed Worker** — Why parked: not in the M-5 anchors, which ask for a measurement, not a gate; S-16's script can be wired into CI later.
- **Multi-language support / language switcher** — Why parked: the user said the app is Polish-language; M-5 only confirms Polish, it does not add other languages.

- **Meal-plan latency measurement and tuning (S-16, S-20)** — Why parked: dropped by the user on 2026-10-11; not needed now. S-20 depended on S-16's numbers. The PRD's 1–2 s ceiling stays unmeasured on the deployed Worker; an unfinished plan was discarded, not archived.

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
- **S-19: user can receive every email the product sends in Polish, because the email templates are Polish and are applied to the production Supabase project, not only the local one** — Archived 2026-10-07 → `context/archive/2026-10-06-polish-auth-emails/`. Lesson: —. Note: manual rows 1.7 (template renders legibly in a real email client), 2.4 (`npm run emails:apply` against production), 2.5 (`npm run emails:check` against production, record `mailer_autoconfirm`) and 2.6 (a real Polish email from the live project) still need a human with a Supabase access token; until then production still sends English emails.
- **S-17: user can read every screen of the app in Polish, because the page language and titles are Polish and no English copy remains in the pages and components, checked by an automated scan that fails on new English strings** — Archived 2026-10-07 → `context/archive/2026-10-06-polish-screen-copy/`. Lesson: —. Note: manual rows 2.5 and 3.6 (browser checks of the Polish form validation and delete-account flow) and 3.7 (native-speaker review that the translated clinical disclaimers match their previous meaning) still need a human; error text passed through the URL stays English until S-18 lands.
- **S-18: user can get every error and validation message in Polish, including those from sign-in and sign-up, because the API routes send codes, the pages show Polish text from one catalogue, and Supabase's English errors are mapped to Polish with a fallback** — Archived 2026-10-11 → `context/archive/2026-10-06-polish-error-messages/`. Lesson: —. Note: manual rows 1.3, 2.9 and 3.6–3.9 (native-speaker wording read and browser checks) still need a human.
