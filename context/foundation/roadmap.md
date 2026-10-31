---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-31
prd_version: 1
main_goal: quality
top_blocker: decisions
milestone_id: redesign-round-2
milestone_seq: 12
milestone_status: open
---

# Roadmap: Dozelia

> Derived from the user's M-12 description and the round 2 design export in `context/design/redesign-round-2/` (`README.md`, `tokens.md`, `prototype/`, brief `context/foundation/design-brief-redesign.md`) + a codebase baseline re-checked on 2026-10-31.
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-12: Redesign round 2** — Status: open

- **Intent:** Apply the round 2 design to the running app: one shared navigation on every signed-in screen, a dashboard with a clear hierarchy, data screens that read as one family, a quiet doctor page and print view, and the remaining screens brought in line, with every existing Polish string and medical notice unchanged.
- **Source materials:** user description (anchors below); `context/design/redesign-round-2/README.md` (decisions, wording table, suggested order), `tokens.md` (new and changed tokens, type scale, navigation), `prototype/` (screens and states); `context/foundation/design-brief-redesign.md`. The PRD has no requirement for the look of the app; the nearest are its usability and Polish-language requirements.
- **Done when:** every S-NN below is `done`.
- **Scope anchors** (user description, verbatim: "Apply the approved redesign", pointing at `context/design/redesign-round-2/`; anchors distilled from that folder's decisions and suggested order):
  - MS-01: One shared navigation on every signed-in screen: a bottom bar with four destinations and a "Menu" panel with all six on a phone, a left side nav from 860 px; none on the shared doctor page, sign-in, sign-up and confirm-email; the new tokens (`--elevation`, `--text-caption`) and the larger desktop page title.
  - MS-02: The dashboard in its new hierarchy: dose log and cycle status first, then today's meal plan with the protein target, then the nausea toggle, then the dose history; safety notices visible in every state.
  - MS-03: Weight, timeline and summary screens as one family (shared spacing, headings, empty states and chart, with the new `--chart-axis` token and the changed chart values).
  - MS-04: A "Kopiuj link" button on the created-link page (decision 3 in the README), keeping the read-only field as the fallback.
  - MS-05: The shared doctor page and the print view as quiet, clinical designs that work on paper (the `.paper` print scope).
  - MS-06: Profile, tapering plan, sign-in, sign-up, confirm-email and home brought in line with the new navigation and patterns, content unchanged.
  - MS-07: Implement with the app's real text constants, never the prototype's; the new strings ("Menu", "Główna nawigacja", "Kopiuj link", "Skopiowano", "Link skopiowany do schowka.", "Tworzenie linku...") are marked for a native-speaker read.
- **Starting point (checked 2026-10-31):** pages are reached through a link row on the dashboard and "Wróć do panelu" back links on `/timeline` and `/summary`; `Topbar.astro` (e-mail, "Panel", "Wyloguj się", and "Nie jesteś zalogowany" when signed out) is used only by the home page. `--chart-line`, `--chart-grid` and the `--sidebar*` tokens exist; `--chart-axis`, `--elevation` and `--text-caption` do not. Print styling is `print:` utilities on `/summary` and `/shared/[token]`. The colour scan and the copy scan fail the build on hard-coded colours and new English strings, and tests pin the medical notices. Browser checks from M-6 to M-11 are still pending a human.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated Polish-language tool linking a dose journal to therapy-aware meal planning. The app has grown from a dose journal into a small record of the therapy (doses, weight, nausea days, a summary and a share link for a doctor); this milestone gives that record a map and one consistent look, for a user who is often unwell and for a doctor who wants facts quickly.

## North star

**S-46: Shared navigation and new tokens** — the north star is the smallest end-to-end slice whose delivery proves the milestone works, placed first because everything else only matters if it works. Here it is the navigation: every other screen in the design sits inside it, so it proves the new shell, the new tokens and the "no new wording without approval" rule before any screen is rebuilt.

## At a glance

| ID   | Change ID            | Outcome (user can …)                                                                              | Prerequisites | PRD refs     | Status   |
| ---- | -------------------- | ------------------------------------------------------------------------------------------------- | ------------- | ------------ | -------- |
| S-46 | app-shell-navigation | reach every signed-in page from one shared navigation, on a phone and on desktop                  | —             | MS-01, MS-07 | done     |
| S-47 | dashboard-hierarchy  | use the dashboard in its new hierarchy, with the dose log and cycle status first                  | S-46          | MS-02, MS-07 | done     |
| S-48 | weight-timeline-r2   | read the weight and timeline screens in the new design, with the chart's own axis colour          | S-46          | MS-03, MS-07 | done     |
| S-49 | summary-share-r2     | use the summary, the share card, the active-link list and the created-link page in the new design | S-46          | MS-03, MS-07 | done     |
| S-50 | share-link-copy      | copy a newly created share link with one button                                                   | S-49          | MS-04, MS-07 | proposed |
| S-51 | doctor-page-print    | give a doctor a quiet shared page and print the summary on paper in the new design                | S-49          | MS-05, MS-07 | proposed |
| S-52 | profile-taper-r2     | use the profile, account deletion and tapering plan inside the new navigation and patterns        | S-46          | MS-06, MS-07 | done     |
| S-53 | entry-screens-r2     | sign in, sign up, confirm their email and see the home page in the new design, with no navigation | S-46          | MS-06, MS-07 | done     |

**Parallel waves** (slices whose Prerequisites are all met run together):

- Wave 1: S-46.
- Wave 2: S-47, S-48, S-49, S-52 and S-53 (each owns different pages; S-48 is the only one adding tokens to `global.css`).
- Wave 3: S-50 and S-51 (both need S-49's summary and created-link layout; S-50 owns the created-link page, S-51 the shared page and the print view).

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below.

| Stream | Theme               | Chain                   | Note                                                                  |
| ------ | ------------------- | ----------------------- | --------------------------------------------------------------------- |
| A      | Shell and daily use | `S-46` → `S-47`         | Quality first: the shell is proved before the busiest screen moves in |
| B      | Data screens        | `S-48`                  | Joins Stream A at `S-46`                                              |
| C      | Doctor              | `S-49` → `S-50`, `S-51` | Joins Stream A at `S-46`; the only stream with new behaviour (copy)   |
| D      | Remaining screens   | `S-52`, `S-53`          | Joins Stream A at `S-46`; content unchanged                           |

## Baseline

What's already in place in the codebase as of `2026-10-31` (re-checked for this milestone, confirmed by the user).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind 4, shadcn/ui; one `Layout.astro`; tokens in `src/styles/global.css` including `--sidebar*` and the chart tokens; colour and copy scans in the build. No shared navigation: a link row on the dashboard and back links on `/timeline` and `/summary`.
- **Backend / API:** present — zod-validated routes for doses, weights, nausea, profile, summary export and share links. No change needed for this milestone.
- **Data:** present — owner-only RLS on every user table, proven by the isolation and deletion-cascade tests. No migration is expected.
- **Auth:** present — Supabase SSR auth; middleware protects every page except the auth pages, home and `/shared/<token>`.
- **Deploy / infra:** present — Cloudflare Workers; CI runs lint, unit tests, type check, build, database tests and the smoke test.
- **Observability:** partial — platform request logs only.
- **Tests:** partial — unit, repo-scan, database and smoke tests; no browser or visual tests, so fidelity to the prototype is a human check.

## Foundations

(None. The navigation tokens arrive with S-46, the first slice that uses them, and the chart axis token with S-48.)

## Slices

### S-46: Shared navigation and new tokens

- **Outcome:** user can reach every signed-in page from one shared navigation, on a phone and on desktop, because the app now has one shell instead of links on the dashboard.
- **Change ID:** `app-shell-navigation`
- **PRD refs:** MS-01, MS-07
- **Prerequisites:** —
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - "Menu" and "Główna nawigacja" are new strings; build with them and list them for a native-speaker read. — Owner: user. Block: no.
  - Do the back links ("Wróć do panelu") and the dashboard link row go in this slice or with each screen's slice? Recommended: the shell removes the dashboard link row and the back links here, so no page shows two navigations. — Owner: TBD. Block: no.
  - Does the Tailwind scan fix (`@source not "../../context";`) go in here? Recommended: yes, it touches the same stylesheet and stops archived HTML from feeding the build. — Owner: user. Block: no.
- **Risk:** It touches every signed-in page at once, so the copy scan, colour scan and the pinned notices must stay green, the menu panel must close on Escape and keep keyboard focus sensible, and the shared page and auth screens must show no navigation. Sequenced first because every other screen sits inside it.
- **Status:** done

### S-47: Dashboard in its new hierarchy

- **Outcome:** user can use the dashboard in its new hierarchy, with the dose log and cycle status first, then today's meal plan with the protein target, then the nausea toggle, then the dose history.
- **Change ID:** `dashboard-hierarchy`
- **PRD refs:** MS-02, MS-07
- **Prerequisites:** S-46
- **Parallel with:** S-48, S-49, S-52, S-53
- **Blockers:** —
- **Unknowns:**
  - The prototype shows three cycle states (due today, missed window, long gap) with the existing text; confirm each maps to an existing state of the app and adds no new rule. — Owner: TBD. Block: no.
- **Risk:** The busiest screen: cycle day, next-dose-due, meal plan and protein figures must not change, safety notices must stay visible in every state and never collapse, and wording must stay byte-identical (before/after capture, as in S-23).
- **Status:** done

### S-48: Weight and timeline in the new design

- **Outcome:** user can read the weight and timeline screens in the new design, as one family with shared spacing, headings and empty states, and a chart with its own axis colour.
- **Change ID:** `weight-timeline-r2`
- **PRD refs:** MS-03, MS-07
- **Prerequisites:** S-46
- **Parallel with:** S-47, S-49, S-52, S-53
- **Blockers:** —
- **Unknowns:**
  - The prototype draws the weight field as a text input; the README says keep the app's number field. Recommended: keep it. — Owner: user. Block: no.
- **Risk:** New `--chart-axis` token and changed `--chart-line` / `--chart-grid` values must hold AA in both themes and keep the chart-token test green; the chart keeps its text alternative with the same numbers and no direction word (Open Roadmap Question 14); a failed lookup still shows the empty state.
- **Status:** done

### S-49: Summary, share card and active links in the new design

- **Outcome:** user can use the summary screen, the share card, the active-link list and the created-link page in the new design.
- **Change ID:** `summary-share-r2`
- **PRD refs:** MS-03, MS-07
- **Prerequisites:** S-46
- **Parallel with:** S-47, S-48, S-52, S-53
- **Blockers:** —
- **Unknowns:**
  - "Tworzenie linku..." (share button while creating) is new; build it and list it for a native-speaker read. — Owner: user. Block: no.
- **Risk:** The consent checkbox, lifetime choice (1, 7 or 14 days), the second tap to end a link and the "link shown once" notice must keep their behaviour and wording; the screen view changes here, the print view in S-51.
- **Status:** done

### S-50: Copy the share link with one button

- **Outcome:** user can copy a newly created share link with one button and see that it was copied, with the read-only field still there as a fallback.
- **Change ID:** `share-link-copy`
- **PRD refs:** MS-04, MS-07
- **Prerequisites:** S-49
- **Parallel with:** S-51
- **Blockers:** —
- **Unknowns:**
  - "Kopiuj link", "Skopiowano" and "Link skopiowany do schowka." are new; build them and list them for a native-speaker read. — Owner: user. Block: no.
- **Risk:** The only new behaviour in the milestone: the clipboard can be unavailable or refused, so the fallback field must keep working, and the link (shown once) must not be stored, logged or sent anywhere by the copy code.
- **Status:** proposed

### S-51: Shared doctor page and print view

- **Outcome:** user can give a doctor a quiet, read-only shared page and print the summary on paper in the new design.
- **Change ID:** `doctor-page-print`
- **PRD refs:** MS-05, MS-07
- **Prerequisites:** S-49
- **Parallel with:** S-50
- **Blockers:** —
- **Unknowns:** —
- **Risk:** The shared page must keep `noindex`, `no-store`, no-referrer and the rate limit, show no name, e-mail or navigation, and keep one neutral page for not-found and expired; the `.paper` scope must print dark on white whatever the theme and without the screen chrome.
- **Status:** proposed

### S-52: Profile and tapering plan in the new design

- **Outcome:** user can use the profile, account deletion and tapering plan inside the new navigation and patterns, with their content unchanged.
- **Change ID:** `profile-taper-r2`
- **PRD refs:** MS-06, MS-07
- **Prerequisites:** S-46
- **Parallel with:** S-47, S-48, S-49, S-53
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Account deletion keeps its typed "DELETE" confirmation and the tapering disclaimer its pinned wording; doses keep the pl-PL decimal comma.
- **Status:** done

### S-53: Sign-in, sign-up, confirm-email and home in the new design

- **Outcome:** user can sign in, sign up, confirm their email and see the home page in the new design, showing only the brand and no navigation.
- **Change ID:** `entry-screens-r2`
- **PRD refs:** MS-06, MS-07
- **Prerequisites:** S-46
- **Parallel with:** S-47, S-48, S-49, S-52
- **Blockers:** —
- **Unknowns:**
  - The confirm-email emoji becomes an icon and the home page's "Informacja" label is dropped (README wording table). Recommended: apply both, wording otherwise unchanged. — Owner: user. Block: no.
- **Risk:** Form attributes, field errors and the missing-config notice (`src/lib/config-status.ts`, not the prototype's text) must stay byte-identical; these screens must not inherit the signed-in navigation.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID            | Suggested issue title                                        | Ready for `/10x-plan` | Notes                                |
| ---------- | -------------------- | ------------------------------------------------------------ | --------------------- | ------------------------------------ |
| S-46       | app-shell-navigation | Add the shared navigation and the round 2 tokens             | yes                   | Run `/10x-plan app-shell-navigation` |
| S-47       | dashboard-hierarchy  | Rebuild the dashboard in the round 2 hierarchy               | no                    | Needs S-46                           |
| S-48       | weight-timeline-r2   | Rebuild weight and timeline in the round 2 design            | no                    | Needs S-46                           |
| S-49       | summary-share-r2     | Rebuild summary, share card and active links in round 2      | no                    | Needs S-46                           |
| S-50       | share-link-copy      | Add a "Kopiuj link" button to the created-link page          | no                    | Needs S-49                           |
| S-51       | doctor-page-print    | Rebuild the shared doctor page and the print view in round 2 | no                    | Needs S-49                           |
| S-52       | profile-taper-r2     | Bring profile and tapering plan into the round 2 design      | no                    | Needs S-46                           |
| S-53       | entry-screens-r2     | Bring sign-in, sign-up, confirm-email and home into round 2  | no                    | Needs S-46                           |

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
18. **The round 2 README marks the prototype "proposed" until the user's browser review (360 px and desktop, light and dark, phone navigation, the three cycle states, doctor page, print view, account deletion) is recorded; the user's M-12 description calls it approved. Record that review in `context/design/redesign-round-2/README.md`, ideally before S-47 to S-53 start.** — Owner: user. Block: no (accepted on the M-12 description, 2026-10-31).
19. **Native-speaker read of the six new strings (MS-07) and of every string moved by this milestone.** — Owner: user. Block: no (release, not building).
20. **Re-run `/design-sync` after S-46 lands, so the Claude Design system matches the repo before Claude Design's current version stops on 2026-12-14?** — Owner: user. Block: no.

## Parked

- **PDF file of the summary** — Why parked: the printable `/summary` already saves as PDF from the browser print dialog; a server-made PDF waits on S-44 and a real need (M-11 anchor MS-04 says "PDF or shareable link"; the link ships).
- **Side effects other than nausea** — Why parked: the M-10 description names a "side-effect log" but only describes nausea; a list of other symptoms needs clinician-approved vocabulary (Open Roadmap Question 15).
- **Dose-history polish (was S-35, MS-04)** — Why parked: only worth doing if the browser checks for S-29 to S-31 show a real problem; dropped from M-9 on 2026-10-12. Options when revived: a clearer "newest 52" note, grouping by month, or a success message naming the changed dose.
- **Weight field as a text input** — Why parked: the round 2 prototype draws it as text so a format message can show; the README keeps the app's number field unless a separate change decides otherwise.
- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due. (When it is built, its emails and notifications must be Polish.)
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #7).
- **Testing RLS or deletion against the production database** — Why parked: the proof runs against a local database in CI.
- **Meal-plan latency measurement and tuning (S-16, S-20)** — Why parked: dropped by the user on 2026-10-11; not needed now. The PRD's 1–2 s ceiling stays unmeasured on the deployed Worker; an unfinished plan was discarded, not archived.
- **A performance check in CI against the deployed Worker** — Why parked: depends on the dropped latency measurement.
- **Multi-language support / language switcher** — Why parked: the app is Polish-language; no other languages are planned.
- **Dark-mode redesign beyond keeping both themes legible** — Why parked: round 2 changes no palette; each screen must stay legible in both themes, but a dedicated dark-mode design pass is a separate change.
- **Figma mock-ups and Figma Code Connect** — Why parked: the user chose Claude Design; the lesson calls Code Connect extra overhead for a small project.
- **Visual-regression (screenshot) tests** — Why parked: not in the M-12 anchors; the visual gate is human review against the prototype.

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
- **M-11: Trends and sharing** (`trends-and-sharing`) — closed 2026-10-31. The data M-10 collected is now easier to read and to take to a doctor: a weight trend chart with its own colour tokens and neutral wording (S-41), a CSV download of doses, weight and nausea days (S-42), a combined date-ordered timeline (S-43), and a time-limited, read-only share link that a doctor opens without an account (S-44) with a list of active links and early revoke (S-45). Sharing was allowed on 2026-10-14 under written guardrails (1, 7 or 14 days, facts only, hashed token, database-set expiry, rate limit, explicit consent). Not yet done by a human: the privacy notice update, the data-protection impact assessment and legal review before the share link reaches production (Open Roadmap Question 8); the two share-link migrations (`20261015120000`, `20261031120000`) and M-10's two (`20261012140000`, `20261012150000`) and `wrangler deploy` for the rate-limit binding; browser checks and a native-speaker read of all new Polish strings for S-41 to S-45; a clean `supabase db reset` run for S-45 row 1.1. PDF export, other symptoms, injection-site log and missed-dose guidance stay parked.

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
- **S-46: user can reach every signed-in page from one shared navigation, on a phone and on desktop, because the app now has one shell instead of links on the dashboard.** — Archived 2026-10-31 → `context/archive/2026-10-31-app-shell-navigation/`. Lesson: —. Note: manual rows 3.11–3.15 (browser checks at 360 px and from 860 px, the Menu panel with and without JavaScript, Escape and focus, print preview, light and dark; native-speaker read of "Menu" and "Główna nawigacja") still need a human. Bottom-bar labels use the full page titles. The dashboard's link row (including its "Wyloguj się" button) and the "Wróć do panelu" links were removed. Follow-ups: the open Menu panel does not close on an outside tap; the phone panel and bottom bar share the label "Główna nawigacja"; auth and shared pages keep a `min-h-screen` wrapper (S-51/S-53).
- **S-47: user can use the dashboard in its new hierarchy, with the dose log and cycle status first, then today's meal plan with the protein target, then the nausea toggle, then the dose history** — Archived 2026-10-31 → `context/archive/2026-10-31-dashboard-hierarchy/`. Lesson: —. Note: manual rows 3.8–3.11 (browser: order at 360 px light/dark and nothing hidden behind the bottom bar, the side-by-side layout from 860 px of content width, every notice visible in the due-today, overdue, missed and long-gap states, the nausea toggle busy state and reload) still need a human. A 14-state before/after capture shows no text added, removed or changed; a repo test pins the section order and that no notice sits in a collapsible (proven red twice). Prototype parts that would add wording (switch-style nausea control, "Wybierz lek.", "Zapisano.") were not used. Follow-up: the protein cap note cannot render with the current constants, so only the repo test covers its placement.
- **S-49: user can use the summary screen, the share card, the active-link list and the created-link page in the new design** — Archived 2026-10-31 → `context/archive/2026-10-31-summary-share-r2/`. Lesson: —. Note: manual rows 2.7–2.10 and 3.6–3.8 (browser: /summary at 360 px and from about 1200 px with the share card and active links in the left column and Tab order following the visual order, the busy "Tworzenie linku..." button, print preview, the created-link page and the shared page section cards in light and dark; native-speaker read of "Tworzenie linku...") still need a human. A 7-state before/after capture shows only clock-minute differences and the intended line-order change on /summary. "Tworzenie linku..." is a new constant in src/lib/errors.ts pinned by a test. The section cards are shared with /shared/[token], so the doctor page already uses the new section style before S-51. Follow-up: the prototype shows the consent error under the checkbox, which would be a behaviour change for a separate change.
- **S-48: user can read the weight and timeline screens in the new design, as one family with shared spacing, headings and empty states, and a chart with its own axis colour** — Archived 2026-10-31 → `context/archive/2026-10-31-weight-timeline-r2/`. Lesson: —. Note: manual rows 2.5 and 3.5–3.8 (browser: /weight and /timeline at 360 px and from 860 px, light and dark, the chart axis and grid, the shared empty state, the edit/delete toggles; screen reader on the chart text alternative) still need a human. New `--chart-axis` token in both themes and `--chart-line` / `--chart-grid` moved to the round 2 values; the chart-token repo test now computes real contrast (axis 4.5:1, line 3:1 on the card, both themes) and was proven red by weakening a token. A 7-state before/after capture is identical; the weight field stays a number field. The S-46 capture harness was made quote-aware. Follow-up: chartTicks runs on an empty series (no visible effect).
- **S-53: user can sign in, sign up, confirm their email and see the home page in the new design, showing only the brand and no navigation** — Archived 2026-10-31 → `context/archive/2026-10-31-entry-screens-r2/`. Lesson: —. Note: manual rows 3.7–3.9 (browser: brand-only header on sign-in, sign-up and confirm-email and the home Topbar at 360 px and desktop, light and dark; the confirm-email icon size and focus outline; the missing-config notice with Supabase unconfigured) still need a human. Before/after capture shows wording and form tags unchanged; the confirm-email emoji is now a lucide icon and a repo test fails on any emoji in `.astro`/`.tsx` under `src/`. The "Informacja" label never existed in the app, so nothing was dropped. API routes, middleware, layouts, navigation, config-status and Banner are unchanged. Follow-ups: `Brand.astro` repeats the shell brand classes (the shell could adopt it later); the prototype disables the home buttons when Supabase is unconfigured and places the missing-config notice under the header.
- **S-52: user can use the profile, account deletion and tapering plan inside the new navigation and patterns, with their content unchanged** — Archived 2026-10-31 → `context/archive/2026-10-31-profile-taper-r2/`. Lesson: —. Note: manual rows 2.7–2.9 and 3.5 (browser: /profile and /taper at 360 px and from about 1200 px, light and dark; "Usuń moje konto" disabled until exactly "DELETE" is typed; the /taper busy state and Back restoring the button; comparison with the round 2 prototype) still need a human. A 12-state before/after capture is identical; the deletion route, the deletion form logic, the taper service, the error texts, the shell and the styles are unchanged; a repo test pins the typed DELETE check, TAPER_DISCLAIMER and the pl-PL decimal comma. The two page lookups now log their errors (lessons.md). Prototype ideas left out: the tapering page back link, disabling fields while busy (their values would not be sent), moving the protein consent text into the checkbox label.
