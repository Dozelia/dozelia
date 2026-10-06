---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-06
prd_version: 1
main_goal: quality
top_blocker: decisions
milestone_id: sourced-safe-meal-plan
milestone_seq: 3
milestone_status: done
---

# Roadmap: Dozelia

> Derived from the user's M-3 description + auto-researched codebase baseline (carried from M-2 and re-checked).
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-3: Sourced and safety-framed meal plan** — Status: done

- **Intent:** Make the protein target and the meal plan defensible. The rule behind the target is written down with a source, the app says plainly that it is informational and does not replace a dietitian, and edge cases (very low weight, conditions such as kidney disease) get a guarded target instead of an unqualified number.
- **Source materials:** user description (anchors below). Context from `context/foundation/prd.md` (v1): `## Non-Goals` (not a replacement for a dietitian or doctor), FR-006, FR-009 and the `## Business Logic` section.
- **Done when:** every S-NN below is `done`.
- **Scope anchors:**
  - MS-01: Write down the protein-per-kg rule and its source.
  - MS-02: Add a visible "informational, not medical advice" notice on the meal plan, as `/taper` already has.
  - MS-03: Cap the protein target for edge cases, such as kidney disease or very low weight.
  - MS-04: The PRD Non-Goals already say this isn't a replacement for a dietitian, so make the app say so too.
- **Starting point (checked 2026-10-06):** the protein target is `weight × 1.2` g with no recorded source and no cap. The dashboard already shows "Informational only — not medical advice" in two places, but neither mentions a dietitian. The profile stores weight, goal weight and dietary exclusions only; there is no health-condition data and the PRD has no requirement for it.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk and recurring nausea days, and have no dedicated tool linking a dose journal to therapy-aware meal planning. The key insight is that the nutritional goal is inverted from typical fitness apps: the point is to reach enough protein despite a low appetite, which makes the protein target the number users will act on and the one that most needs to be defensible.

## North star

**S-10: User sees the protein target together with the rule behind it and its source** — it is the slice that makes the product's central number defensible, which is what this quality-first milestone exists to prove.

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core of the milestone, placed as early as its Prerequisites allow because everything else only matters if it works.

## At a glance

| ID   | Change ID                  | Outcome (user can …)                                                                                                                                | Prerequisites | PRD refs             | Status |
| ---- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | -------------------- | ------ |
| S-10 | protein-rule-sourced       | see their daily protein target together with the rule behind it and a source for that rule                                                          | —             | MS-01, FR-009        | done   |
| S-11 | meal-plan-dietitian-notice | see, in every state of the meal plan, a notice that it is informational only and does not replace a dietitian or doctor                             | —             | MS-02, MS-04, FR-006 | done   |
| S-12 | protein-target-guard       | see a capped target, or a "talk to your doctor or dietitian" message, instead of an unguarded number when their weight or target is in an edge case | S-10          | MS-03, FR-009        | done   |
| S-13 | health-condition-opt-out   | tell the app they have a condition such as kidney disease and get no protein target, with a pointer to their doctor                                 | S-12          | MS-03                | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                           | Chain                    | Note                                                                                                |
| ------ | ------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------- |
| A      | Sourced, guarded protein target | `S-10` → `S-12` → `S-13` | Carries the north star `S-10`; sequenced for quality, so the number is sourced before it is capped. |
| B      | Honest framing of the meal plan | `S-11`                   | Standalone and ready now; runs in parallel with Stream A.                                           |

## Baseline

What's already in place in the codebase as of `2026-10-05` (carried from M-2, re-checked against the code and confirmed by the user).
Nothing below needs re-scaffolding.

- **Frontend:** present — Astro SSR with React islands, Tailwind and shadcn/ui; dashboard, profile and tapering pages.
- **Backend / API:** present — Astro API routes with zod validation.
- **Data:** present — Supabase Postgres with RLS; `profiles` holds weight, goal weight and dietary exclusions, with no health-condition columns.
- **Auth:** present — Supabase SSR auth, protected routes in middleware.
- **Deploy / infra:** present — live on Cloudflare Workers (`dozelia`), deployed with `wrangler deploy`; migrations applied with the Supabase CLI.
- **Observability:** partial — platform request logs only.

## Foundations

(None. Everything M-3 needs is introduced inside the first vertical slice that uses it.)

## Slices

### S-10: User sees the protein target together with the rule behind it and its source

- **Outcome:** user sees their daily protein target together with the rule that produced it and a source for that rule, instead of an unexplained number.
- **Change ID:** `protein-rule-sourced`
- **PRD refs:** MS-01, FR-009
- **Prerequisites:** —
- **Parallel with:** S-11
- **Blockers:** —
- **Unknowns:**
  - Resolved 2026-10-06 by a literature check (`context/foundation/protein-rule-sources.md`): 1.2 g/kg is the lower bound of the 1.2–1.6 g/kg range proposed during active weight reduction in the 2025 joint advisory of four professional societies, so the number stays and gets its source. Not reviewed by a dietitian — the slice must say so. Known limitation: the sources use adjusted body weight and the profile has no height. — Owner: user, possibly a dietitian (to confirm). Block: no.
- **Risk:** A number shown with a source implies clinical backing, so a wrong or unverifiable citation does harm; the rule and its source must live in one reviewed place that the other slices in this milestone reuse.
- **Status:** done

### S-11: User sees a clear "informational, not a replacement for a dietitian" notice on the meal plan

- **Outcome:** user sees, in every state of the meal plan (with meals, empty list, nausea on), a visible notice that it is informational only and does not replace a dietitian or doctor.
- **Change ID:** `meal-plan-dietitian-notice`
- **PRD refs:** MS-02, MS-04, FR-006
- **Prerequisites:** —
- **Parallel with:** S-10
- **Blockers:** —
- **Unknowns:** —
- **Risk:** The dashboard already carries two "not medical advice" notices that never mention a dietitian, so the change is wording and placement; the risk is clutter or a state where the notice is missing, not a technical one.
- **Status:** done

### S-12: User with an edge-case weight or target sees a guarded protein target

- **Outcome:** user whose weight is very low, or whose computed target would exceed a sensible daily cap, sees a capped target or a "talk to your doctor or dietitian" message instead of an unguarded number.
- **Change ID:** `protein-target-guard`
- **PRD refs:** MS-03, FR-009
- **Prerequisites:** S-10
- **Parallel with:** S-11
- **Blockers:** —
- **Unknowns:**
  - Resolved 2026-10-06 by orchestrator decision on the user's delegation (see `context/foundation/protein-rule-sources.md`, "Decisions for S-12 and S-13"): below 50 kg show no target and refer to a doctor or dietitian; never show a goal above 2.0 g/kg; no height field. Not clinician-reviewed. — Owner: user, possibly a dietitian (to confirm). Block: no.
- **Risk:** Withholding a number must be explicit and explained, never a silent blank; the thresholds sit next to the sourced rule from S-10 so the two cannot drift apart.
- **Status:** done

### S-13: User can say they have a condition such as kidney disease and get no protein target

- **Outcome:** user can tell the app they have a condition such as kidney disease, and the app then withholds the protein target and points them to their doctor.
- **Change ID:** `health-condition-opt-out`
- **PRD refs:** MS-03
- **Prerequisites:** S-12
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:**
  - Resolved 2026-10-06 by orchestrator decision on the user's delegation: collect one consent-based yes/no setting ("my doctor advised a different protein intake, for example because of kidney disease"), no diagnosis list; it hides the protein goal and the protein-based meal list; no new PRD requirement beyond MS-03. A privacy notice and any data-protection assessment still need human legal review (follow-up). — Owner: user. Block: no.
- **Risk:** It adds a new kind of sensitive health data, so storage, access rules and account deletion must all cover it; the setting is a single yes/no with no diagnosis, kept minimal on purpose.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID                  | Suggested issue title                                      | Ready for `/10x-plan` | Notes                                                                                        |
| ---------- | -------------------------- | ---------------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------- |
| S-10       | protein-rule-sourced       | Show the protein target with its rule and source           | yes                   | Run `/10x-plan protein-rule-sourced`. Source check done; not dietitian-reviewed.             |
| S-11       | meal-plan-dietitian-notice | Say on the meal plan that it does not replace a dietitian  | yes                   | Run `/10x-plan meal-plan-dietitian-notice`                                                   |
| S-12       | protein-target-guard       | Cap or withhold the protein target for edge-case weights   | yes                   | Run `/10x-plan protein-target-guard`. Decisions in the sources file; not clinician-reviewed. |
| S-13       | health-condition-opt-out   | Let users hide the protein target on their doctor's advice | no                    | Done.                                                                                        |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **(Resolved 2026-10-06, pending dietitian confirmation.)** Daily protein rule: 1.2 g/kg, from the 2025 joint advisory (1.2–1.6 g/kg during active weight reduction). Sources and limits in `context/foundation/protein-rule-sources.md`. — Owner: user, possibly a dietitian (to confirm). Block: no.
2. **(Resolved 2026-10-06 by orchestrator decision, pending clinician confirmation.)** Low-weight guard: below 50 kg show no protein target; never above 2.0 g/kg; no height field. Details in `context/foundation/protein-rule-sources.md`. — Owner: user, possibly a dietitian (to confirm). Block: no.
3. **(Resolved 2026-10-06 by orchestrator decision; legal review still advised.)** The app collects one consent-based yes/no setting that hides the protein target, with no diagnosis list. A privacy notice and any data-protection assessment need human legal review. — Owner: user. Block: no.
4. **The per-phase meal rule shipped in M-2 (S-09) is an unreviewed placeholder: should a dietitian review become its own slice in this milestone?** — Owner: user. Block: no. (Not sliced because none of the M-3 scope anchors name it; say so and it becomes a slice.)
5. **Is the 4-week step-down tapering rule (placeholder, FR-010) acceptable, or does a clinician need to confirm or replace it? The Wegovy dose ladder in the tapering schedule is also still unverified against the primary label.** — Owner: user. Block: no (the schedule ships behind a disclaimer).
6. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide.

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under `main_goal: speed` and the 2026-10-14 deadline, non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`). Becomes cheaper once S-07 defines per-drug next-dose-due.
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version.
- **Admin role (account review/disable)** — Why parked: no FR covers it (Open Roadmap Question #3).

## Milestone History

- **M-1: First usable dose-to-meal-plan flow** (`first-dose-to-mealplan-flow`) — closed 2026-10-05. A user can log a dose and immediately see a cycle-day-matched meal plan with a nausea toggle, backed by profile inputs and account deletion; the tapering schedule shipped with an unconfirmed placeholder rule.
- **M-2: All three GLP-1 drugs supported end to end** (`all-three-drugs-supported`) — closed 2026-10-05. Ozempic, Mounjaro and Wegovy can be logged; cycle day, next-dose-due and overdue/missed state follow a per-drug rule table; /taper uses the per-drug dose ladder; the meal plan varies by cycle phase (placeholder rule, needs dietitian review).
- **M-3: Sourced and safety-framed meal plan** (`sourced-safe-meal-plan`) — closed 2026-10-06. The protein target shows its rule (1.2 g/kg) and sources, the meal plan says it does not replace a dietitian or doctor, the target is withheld below 50 kg and never exceeds 2.0 g/kg, and a user can hide it on their doctor's advice. The rule and thresholds come from published sources and orchestrator decisions and are not clinician-reviewed.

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
