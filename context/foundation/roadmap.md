---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-31
prd_version: 1
main_goal: quality
top_blocker: decisions
milestone_id: trends-and-sharing
milestone_seq: 11
milestone_status: open
---

# Roadmap: Dozelia

> Derived from the user's M-11 description (anchors below) + a codebase baseline re-checked against `/weight`, `/summary`, the colour tokens and the middleware.
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-11: Trends and sharing** — Status: open

- **Intent:** Make the data M-10 collected easier to read and easier to take to a doctor: the weight history gets a trend chart, doses, weight and nausea days can be seen together, and the user can export or share them without printing.
- **Source materials:** user description (anchors below). The PRD has no requirement for any of these (see Open Roadmap Questions 13 and 16); the nearest are FR-007, FR-009 and the M-10 `/summary` page.
- **Done when:** every S-NN below is `done`.
- **Scope anchors** (user description, verbatim: "Weight trend chart. /weight is only a list. A small sparkline or line chart (it needs its own colour tokens) would show the trend at a glance. Keep the wording neutral, as Open Question 14 requires. - Dose, weight and nausea timeline. One view of all three, so a user can see, for example, nausea clustering in the days after a dose increase. - CSV export. It's parked, but now cheap, because /summary already holds the queries. It's also useful to doctors who paste the data into their own systems. - PDF or shareable summary link. A time-limited, read-only link a doctor can open without printing. This needs care because it's health data."):
  - MS-01: Show the weight history as a small trend chart with its own colour tokens and neutral wording.
  - MS-02: Show doses, weight and nausea days together in one timeline.
  - MS-03: Offer a CSV download of doses, weight and nausea days.
  - MS-04: Offer a time-limited, read-only link to the summary that a doctor can open without printing or signing in.
- **Starting point (checked 2026-10-13):** `/weight` and `/summary` are lists. The only chart colours are the stock `--chart-1..5` tokens in `global.css`, which are not part of the Dozelia palette, and the colour scan allows only tokens. `/summary` loads doses, weight entries and nausea days with owner-only queries and an existing `nauseaDaysAfterDose` helper. Doses store only a drug and a date (no strength), so a "dose increase" cannot be derived from the data today. Every page except the auth pages is behind sign-in in the middleware, so a link a doctor opens without an account has no precedent. Two M-10 migrations still reach production only by a human step.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated Polish-language tool linking a dose journal to therapy-aware meal planning. M-10 made the app remember how the user responded (weight and nausea) next to each dose; this milestone makes that record readable at a glance and portable to a doctor.

## North star

**S-41: Weight trend chart** — it is the smallest slice that proves the milestone's two new ingredients: chart colour tokens that pass the colour scan, and neutral wording for a trend. (North star here means the smallest end-to-end slice whose delivery proves the milestone works, placed first because everything else only matters if it works.)

## At a glance

| ID   | Change ID            | Outcome (user can …)                                                                             | Prerequisites | PRD refs      | Status |
| ---- | -------------------- | ------------------------------------------------------------------------------------------------ | ------------- | ------------- | ------ |
| S-41 | weight-trend-chart   | see their weight history as a small trend chart on the weight page, in neutral wording           | —             | MS-01, FR-009 | done   |
| S-42 | summary-csv-export   | download their doses, weight entries and nausea days as a CSV file                               | —             | MS-03         | done   |
| S-43 | combined-timeline    | see doses, weight entries and nausea days together in one date-ordered timeline                  | S-41          | MS-02, FR-007 | done   |
| S-44 | summary-share-link   | create a time-limited, read-only link to their summary that a doctor can open without an account | —             | MS-04         | done   |
| S-45 | summary-share-revoke | see their active share links and end one before it expires                                       | S-44          | MS-04         | done   |

**Parallel waves** (slices whose Prerequisites are all met run together):

- Wave 1: S-41 and S-42 (no shared files; S-44 joins this wave (its blocking decision was made 2026-10-14), but it adds a migration, so serialize it with any other migration).
- Wave 2: S-43 (needs S-41's chart tokens and component) and S-45 (needs S-44).

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below.

| Stream | Theme   | Chain           | Note                                                                          |
| ------ | ------- | --------------- | ----------------------------------------------------------------------------- |
| A      | Trends  | `S-41` → `S-43` | Quality first: wording and colour rules are proved on one chart before reuse  |
| B      | Export  | `S-42`          | Standalone; reads the same queries as `/summary`                              |
| C      | Sharing | `S-44` → `S-45` | Gated by a privacy decision; the only slice that exposes data outside sign-in |

## Baseline

What's already in place in the codebase as of `2026-10-13` (carried from M-10, re-checked for this milestone).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind 4, shadcn/ui; `/weight` and `/summary` are the list pages to extend; the colour scan fails the build on any non-token colour. No chart component exists and the chart tokens are unthemed defaults.
- **Backend / API:** present — zod-validated routes for doses, weights, nausea and profile; the `/summary` queries and `nauseaDaysAfterDose` are reusable. No file-download route exists.
- **Data:** present — owner-only RLS for doses, profiles, weight entries and nausea days. A share-link table does not exist and would be new (it must be covered by the isolation and deletion-cascade tests).
- **Auth:** present — Supabase SSR auth; middleware sends every protected route to sign-in, and no route is readable without an account except the auth pages.
- **Deploy / infra:** present — live on Cloudflare Workers; CI runs lint, unit tests, type check, build, database tests and smoke test. Migrations reach production only by a human step.
- **Observability:** partial — platform request logs only.
- **Tests:** partial — unit tests, database tests and a smoke test; no end-to-end browser tests.

## Foundations

(None. The chart tokens are introduced in S-41, the first slice that draws a chart; the share-link table in S-44.)

## Slices

### S-41: Weight trend chart

- **Outcome:** user can see their weight history as a small trend chart on the weight page, in neutral wording, because the existing entries are now also drawn over time.
- **Change ID:** `weight-trend-chart`
- **PRD refs:** MS-01, FR-009
- **Prerequisites:** —
- **Parallel with:** S-42, S-44
- **Blockers:** —
- **Unknowns:**
  - Sparkline or a line chart with axes and the goal weight line? Recommended: a small line chart with first and last values labelled, goal weight left out. — Owner: user. Block: no.
  - The wording (heading, empty state, text alternative for the chart) has no approved Polish constants; it must go in the copy catalogue and state numbers only, with no advice (Open Roadmap Question 14). — Owner: TBD. Block: no.
- **Risk:** The chart needs its own colour tokens, and the colour scan allows only tokens, so the tokens must exist in both themes before any chart code uses them. The chart must also work without sight of colour (a text alternative with the same numbers) and with one or zero entries.
- **Status:** done

### S-42: CSV export of the summary data

- **Outcome:** user can download their doses, weight entries and nausea days as a CSV file, because the summary queries now also feed a download.
- **Change ID:** `summary-csv-export`
- **PRD refs:** MS-03
- **Prerequisites:** —
- **Parallel with:** S-41, S-44
- **Blockers:** —
- **Unknowns:**
  - One file with a row per event, or one file per kind? Recommended: one file, one row per event, with a kind column, because a doctor pastes it into one sheet. — Owner: user. Block: no.
  - Which separator and encoding make it open correctly in Polish-locale spreadsheets (semicolon, byte-order mark)? — Owner: TBD. Block: no.
- **Risk:** It is a new download route, so it must return only the signed-in user's rows (RLS) and require sign-in like `/summary`. Dates use the Warsaw helper, numbers keep a stable machine format, and a failed lookup must fail the download, not produce a file that looks complete.
- **Status:** done

### S-43: Dose, weight and nausea timeline

- **Outcome:** user can see doses, weight entries and nausea days together in one date-ordered timeline, because the three existing lists are merged on one view.
- **Change ID:** `combined-timeline`
- **PRD refs:** MS-02, FR-007
- **Prerequisites:** S-41
- **Parallel with:** S-45
- **Blockers:** —
- **Unknowns:**
  - The anchor's example is "nausea clustering after a dose increase", but doses store no strength, so an increase cannot be shown. Show dose events only, or add a strength field first (a separate, unanchored change)? Recommended: dose events only. — Owner: user. Block: no.
  - List grouped by day, or a chart with markers (reusing S-41's tokens)? Recommended: a day-grouped list with the S-41 chart above it. — Owner: user. Block: no.
- **Risk:** It must state facts and imply no cause ("nausea after a dose" is a count, not a claim). Reading three tables must stay within the page's current speed, and the cycle day, next-dose-due and meal plan must not change.
- **Status:** done

### S-44: Time-limited share link for the summary

- **Outcome:** user can create a time-limited, read-only link to their summary that a doctor can open without an account, because the summary can now be read through a token instead of a session.
- **Change ID:** `summary-share-link`
- **PRD refs:** MS-04
- **Prerequisites:** —
- **Parallel with:** S-41, S-42
- **Blockers:** —
- **Planning decisions (2026-10-14, delegated to the orchestrator by the user, from a GDPR / Polish-law analysis; not legal advice):** A user-initiated, time-limited, revocable link is allowed. Lifetime: default 7 days, choices 1, 7 or 14 days, never longer. The shared page shows facts only: no name, email or account identifier, plus the "does not replace a doctor" notice. Token: at least 128 bits of randomness, stored only as a hash. The public route sends `noindex`, `Cache-Control: no-store` and a no-referrer policy, and is rate-limited. An explicit consent step precedes link creation.
- **Unknowns:**
  - The Polish consent and notice wording has not been read by a human: list it under NEEDS HUMAN CHECK. A privacy notice update, a data-protection impact assessment and legal review must be done before the feature reaches production (Open Roadmap Question 8); they gate release, not building. — Owner: user. Block: no.
  - PDF as well? Recommended: no, the print page already saves as PDF from the browser; PDF stays parked. — Owner: user. Block: no.
- **Risk:** This is the only slice that opens data outside sign-in. The token must be unguessable, stored hashed, expire on the server, expose only the summary content, and be removed with the account; the new table must pass the owner-only isolation test and the deletion-cascade test, and the public route must be read-only and carry the same "does not replace a doctor" notice.
- **Status:** done

### S-45: End a share link early

- **Outcome:** user can see their active share links and end one before it expires, because links are now listed and can be revoked.
- **Change ID:** `summary-share-revoke`
- **PRD refs:** MS-04
- **Prerequisites:** S-44
- **Parallel with:** S-43
- **Blockers:** —
- **Unknowns:** —
- **Risk:** A revoked link must stop working immediately, including for a page already cached, and another account must not be able to list or revoke it.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID            | Suggested issue title                                   | Ready for `/10x-plan` | Notes                              |
| ---------- | -------------------- | ------------------------------------------------------- | --------------------- | ---------------------------------- |
| S-41       | weight-trend-chart   | Add a weight trend chart with its own colour tokens     | yes                   | Run `/10x-plan weight-trend-chart` |
| S-42       | summary-csv-export   | Add a CSV download of doses, weight and nausea days     | yes                   | Run `/10x-plan summary-csv-export` |
| S-43       | combined-timeline    | Add a combined dose, weight and nausea timeline         | no                    | Needs S-41                         |
| S-44       | summary-share-link   | Add a time-limited read-only share link for the summary | yes                   | Run `/10x-plan summary-share-link` |
| S-45       | summary-share-revoke | Let the user see and end active share links             | no                    | Done and archived                  |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog.

## Open Roadmap Questions

1. **(Resolved 2026-10-11.)** The user's Anthropic plan includes Claude Design. — Owner: user. Block: no.
2. **(Resolved 2026-10-11.)** The visual direction is saved in `context/foundation/design-brief.md` (dashboard) and `context/foundation/design-brief-screens.md` (other screens). — Owner: user. Block: no.
3. **(Resolved 2026-10-11.)** The home page stays inside S-24. — Owner: user. Block: no.
4. **Tapering (S-04) has no table of its own, so there is no "new S-04 table" for the deletion cascade to cover — confirm that reading, or say if you expect a tapering table in a later change.** — Owner: user. Block: no.
5. **The per-phase meal rule shipped in M-2 (S-09) is an unreviewed placeholder: should a dietitian review become its own slice?** — Owner: user. Block: no.
6. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it? The Wegovy dose ladder is also still unverified against the primary label.** — Owner: user. Block: no (the schedule ships behind a disclaimer).
7. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide. (If an admin role is ever built, it must be added to the isolation test.)
8. **A privacy notice and any data-protection assessment for the health data the app stores still need human legal review (this now also covers sharing it through a link). Sharing was allowed on 2026-10-14 under the S-44 guardrails; the notice update, the assessment and legal review must be done before S-44 reaches production.** — Owner: user. Block: no (production release of S-44 only).
9. **Medical and clinical wording (the safety notice, the protein rule's sources, the tapering disclaimer) is Polish today but has not been read by a Polish-speaking clinician.** — Owner: user. Block: no.
10. **Pending human checks from M-5: native-speaker read of the Polish messages and browser checks (S-18 rows 1.3, 2.9, 3.6–3.9), and running `npm run emails:apply` so production sends Polish emails (S-19).** — Owner: user. Block: no.
11. **(Resolved 2026-10-12.)** Yes: M-8 (`dose-history`) adds a dose history and lets the user edit and delete older doses. — Owner: user. Block: no.
12. **Do existing production doses contain duplicates (same user, drug and date), and how should they be handled when the duplicate rule is applied?** — Owner: TBD. Block: no (to settle before the S-27 migration reaches production).
13. **The PRD has no requirement for a weight history, a saved nausea log or a doctor export — add FRs (a PRD update) before or alongside M-10, or accept the user's M-10 description as the source of record?** — Owner: user. Block: no.
14. **Is neutral wording of the weight trend (numbers only, no advice) acceptable, or must a clinician review any wording that interprets a trend?** — Owner: user. Block: no.
15. **Which symptoms besides nausea should be loggable, and with what wording? This needs a clinician-approved list, so it is not invented here.** — Owner: user. Block: no (parked).
16. **The PRD has no requirement for a trend chart, a combined timeline, a CSV export or a share link — add FRs (a PRD update) or accept the M-11 description as the source of record? A share link also changes the PRD's Access Control (data readable without an account).** — Owner: user. Block: no (S-44 accepted on the M-11 description, 2026-10-14).
17. **Should doses store a strength (mg) so a timeline can show a dose increase? Today only drug and date are saved; adding it is a separate change with its own migration, not part of M-11.** — Owner: user. Block: no.

## Parked

- **PDF file of the summary** — Why parked: the printable `/summary` already saves as PDF from the browser print dialog; a server-made PDF waits on S-44 and a real need (M-11 anchor MS-04 says "PDF or shareable link"; the link ships).
- **Side effects other than nausea** — Why parked: the M-10 description names a "side-effect log" but only describes nausea; a list of other symptoms needs clinician-approved vocabulary (Open Roadmap Question 15).
- **Shared site header (was S-34, MS-03)** — Why parked: needs the user's yes/no decision and approved Polish nav wording; dropped from M-9 on 2026-10-12. A `Topbar.astro` already exists.
- **Dose-history polish (was S-35, MS-04)** — Why parked: only worth doing if the browser checks for S-29 to S-31 show a real problem; dropped from M-9 on 2026-10-12. Options when revived: a clearer "newest 52" note, grouping by month, or a success message naming the changed dose.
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
- **M-9: Small cleanups** (`small-cleanups`) — closed 2026-10-12. The tapering page shows doses with a pl-PL decimal comma (S-32) and the unused `LibBadge.astro` is deleted (S-33). The shared site header and the dose-history polish were parked, not delivered, because they wait on the user's decision and browser checks. S-32's browser and curl checks (rows 1.6–1.9) still need a human, and the local smoke test was not run.
- **M-10: Weight and symptom log** (`weight-and-symptom-log`) — closed 2026-10-13. The dose journal now connects to outcomes: the user keeps a weight history with the change since the previous entry on a new `/weight` page (S-36), the protein target follows the latest logged weight with the profile weight as fallback and the existing limits unchanged (S-37), "nausea today" is saved per day and pre-selects the light meal plan on return (S-38), each dose in the history shows the nausea days that followed it (S-39), and a printable `/summary` page collects doses, weight and nausea days for a doctor (S-40). Two migrations (`20261012140000_create_weight_entries`, `20261012150000_create_nausea_days`) reach production only by a human step, until then the new data shows an error or falls back softly. Browser checks (S-36 3.6, S-37 2.8, S-38 3.6, S-39 2.7, S-40 2.7 and 2.8) and a native-speaker read of the new Polish strings still need a human; the summary page renders the meal-plan disclaimer, whose body names a meal plan, and needs a summary-specific, clinician-reviewed wording decision. CSV export and other symptoms stay parked.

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
- **S-33: user can rely on the app shipping no dead UI component, because `LibBadge.astro` is deleted and lint, type check, build and the colour scan still pass** — Archived 2026-10-12 → `context/archive/2026-10-12-remove-lib-badge/`. Lesson: —.
- **S-32: user can read every dose on the tapering page with a pl-PL decimal comma** — Archived 2026-10-12 → `context/archive/2026-10-12-taper-pl-decimals/`. Lesson: —. Note: manual rows 1.6–1.9 (signed-in curl or browser checks that `/taper` shows "0,25 mg", "12,5 mg" etc. with option `value` still in dot form, a before/after text capture of wegovy 2.4, and submitting the dose form) were NOT run — the user chose to skip curl checks — and still need a human. Follow-up: `dashboard.astro` has its own `formatNumber` duplicating `formatPlDecimal`.
- **S-36: user can log their weight on a date and see their weight history, newest first, with the change since the previous entry** — Archived 2026-10-12 → `context/archive/2026-10-12-weight-log/`. Lesson: —. Note: manual row 3.6 (browser: `/weight` layout, focus outlines, edit toggle and dark mode) still needs a human; the migration `20261012140000_create_weight_entries` reaches production only by a human step.
- **S-38: user can save "nausea today" for a day, so the choice is remembered for that day and the meal plan variant follows it** — Archived 2026-10-12 → `context/archive/2026-10-12-nausea-day-log/`. Lesson: —. Note: manual row 3.6 (browser: dashboard nausea checkbox look, focus outline, dark mode, reload keeps it ticked) still needs a human; the migration `20261012150000_create_nausea_days` reaches production only by a human step. The `?nausea=1` address toggle is no longer read.
- **S-37: user can see the daily protein target follow their latest logged weight, with the existing limits still applied** — Archived 2026-10-13 → `context/archive/2026-10-12-protein-target-from-log/`. Lesson: log the error of every lookup whose null result changes behaviour (`context/foundation/lessons.md`). Note: the latest log entry (newest date) wins and the profile weight is only the fallback when there are no entries; `PROTEIN_RULE`, `PROTEIN_GUARD` and the target functions are unchanged and their tests stay green. Manual row 2.8 (browser: protein card line wrapping, best checked at phone width with an entry from a previous year) still needs a human. Follow-up: the profile weight label could say it only matters until the first log entry (wording change).
- **S-39: user can see, next to each dose in the history, whether nausea was logged in the days after it** — Archived 2026-10-13 → `context/archive/2026-10-12-nausea-next-to-dose/`. Lesson: —. Note: the window is the dose date up to the day before the next later dose, capped at 7 days and at today, shown as plain counts; a failed or cut-off (1000 rows) lookup shows no nausea line instead of a false "none". Row 2.6 (cycle day, next-dose-due and meal plan unchanged) was covered by code review of the diff, not a live before/after capture. Manual row 2.7 (browser: spacing, dark mode, narrow width of the new line) still needs a human. Follow-up: S-40 can reuse `nauseaDaysAfterDose`.
- **S-40: user can open a printable summary of their doses, weight entries and nausea days to take to a doctor** — Archived 2026-10-13 → `context/archive/2026-10-13-doctor-summary/`. Lesson: —. Note: `/summary` is a protected, read-only page that reuses the existing queries (owner-only through RLS), shows facts only (no weight change column), and renders the existing `MEAL_PLAN_DISCLAIMER` constant; CSV stays parked. Manual rows 2.7 (browser: print preview hides nav, back link and button, fits on paper, legible in dark mode and at phone width) and 2.8 (browser: the Print button opens the print dialog) still need a human. Decision for the product owner: the disclaimer body says "Ten plan posiłków…" and so names a meal plan that is not on this page; a summary-specific, clinician-reviewed constant is needed (Open Roadmap Question 9). Follow-up: the dashboard keeps its own copy of the nausea-count lookup that `loadNauseaCounts` could replace.
- **S-41: user can see their weight history as a small trend chart on the weight page, in neutral wording** — Archived 2026-10-13 → `context/archive/2026-10-13-weight-trend-chart/`. Lesson: —. Note: new `--chart-line` and `--chart-grid` tokens in both themes; the chart states first value, last value and entry count only (no direction word, Open Question 14); fewer than two entries shows one sentence. Manual rows 2.8 (light/dark), 2.9 (320–375 px), 2.10 (screen reader) and 2.11 (native Polish speaker) still need a human. On a failed weight lookup the chart card shows the "fewer than two entries" sentence (plan choice; the error is now logged). Follow-up: S-43 can reuse the tokens.
- **S-42: user can download their doses, weight entries and nausea days as a CSV file** — Archived 2026-10-13 → `context/archive/2026-10-13-summary-csv-export/`. Lesson: —. Note: `GET /api/summary/export` returns one file with a row per event (`rodzaj;data;lek;waga_kg`, semicolon, UTF-8 with BOM, weight with a decimal comma), reads every row in pages, filters by `user_id` on top of row-level security (added by the impl review), and sends no file when any lookup fails. Manual rows 1.4 (native speaker reads the new Polish strings), 2.9 (a broken lookup gives the error banner and no file), 2.10 (the file opens correctly in a Polish-locale spreadsheet) and 2.11 (the "Pobierz CSV" link in light/dark, phone width, print preview) still need a human. The PRD has no requirement for it (Open Roadmap Question 16).
- **S-43: user can see doses, weight entries and nausea days together in one date-ordered timeline** — Archived 2026-10-13 → `context/archive/2026-10-13-combined-timeline/`. Lesson: —. Note: a new protected page `/timeline` (linked from the dashboard) shows the S-41 weight chart above a day-grouped list, newest first, of dose events (drug and date only, no strength), weights and nausea days, stating facts and no cause. When a list is cut off, days older than the oldest shown date of every cut-off list are left out and a note says from which date; a failed lookup shows one sentence instead of a partial view. The dashboard diff is only the nav link and import. Manual rows 1.4 (native speaker reads the new Polish strings), 2.10 (dashboard cycle day, next-dose-due and meal plan text identical before and after, compared against a master build), 2.11 (light/dark, 320–375 px) and 2.12 (screen reader) still need a human. Dose strength is not stored, so a "dose increase" cannot be shown (Open Roadmap Question 17).
- **S-44: user can create a time-limited, read-only link to their summary that a doctor can open without an account** — Archived 2026-10-31 → `context/archive/2026-10-15-summary-share-link/`. Lesson: —. Note: link lifetime 1, 7 (default) or 14 days, set by a database trigger; the public page `/shared/<token>` reads through one `security definer` function (`shared_summary`, empty search path) with no session and no service-role key, shows facts only plus the "does not replace a doctor" notice, and sends `noindex`, `no-store` and no-referrer headers with a 30 requests/minute limit that fails closed. Only the token hash is stored; the table is covered by the isolation and deletion-cascade tests. An Opus review round fixed a limiter-failure response, the consent wording about live data, and a missing search-path test. Manual rows 3.5 (browser: consent card, created-link page and shared page in light/dark at phone width) and 3.6 (native-speaker read of every new Polish string; legal read of the consent text) still need a human. Before production: the migration `20261015120000_create_summary_shares` is a human step, `wrangler deploy` creates the rate-limit binding, and the privacy notice, impact assessment and legal review are required (Open Roadmap Question 8). Follow-ups: the token appears in Cloudflare request logs, direct Supabase RPC calls skip the Worker limit, expired rows are never deleted, link creation is not capped, and the labels "Link działa do" and "Link ważny do" differ.
- **S-45: user can see their active share links and end one before it expires** — Archived 2026-10-31 → `context/archive/2026-10-31-summary-share-revoke/`. Lesson: cap user-created rows at or below the list that is the only place to act on them (`context/foundation/lessons.md`). Note: the database stamps `revoked_at` itself (no un-revoking), only that column can be updated by the owner, and `shared_summary` treats an ended link like an expired or unknown one (same 404). `/summary` lists the 20 newest active links with creation time, expiry and lifetime (never a token or URL) and each row ends its link behind a second tap; another account or a repeat gets one neutral error. The earlier "a link cannot be ended early" wording is replaced. Verified: lint, type check, build, 385 unit tests, 203 database tests, live curl checks and the smoke test against a local preview (the local Supabase stack had to be restarted first). Manual rows 1.1 (clean `supabase db reset` applies both share migrations), 3.3 (browser: list and end confirmation in light/dark at phone width, keyboard focus) and 3.4 (native-speaker read of all new and changed Polish strings; legal read of the changed explanation and consent) still need a human. The migration `20261031120000_summary_shares_revoke` reaches production only by a human step, together with S-44. Follow-ups: only the 20 newest active links are listed while creation is uncapped, Supabase default `TRUNCATE` rights on user tables should be checked in a hardening change, expired and ended rows are never deleted, and a direct database insert can set its own `revoked_at` (harmless).
