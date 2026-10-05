---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-23
updated: 2026-10-05
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: first-dose-to-mealplan-flow
milestone_seq: 1
milestone_status: done
---

# Roadmap: Dozelia

> Derived from `context/foundation/prd.md` (v1) + auto-researched codebase baseline.
> Edit-in-place; archive when superseded.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-1: First usable dose-to-meal-plan flow** — Status: done

- **Intent:** Ship the PRD's Primary Success Criterion end-to-end — an account holder logs a dose, immediately sees a cycle-day-matched meal plan (protein goal + concrete meals) that respects their weight and dietary exclusions, and can toggle a nausea-adapted variant. This is the flow that proves the core hypothesis — the central bet this product must validate — that a GLP-1-therapy-aware meal plan beats generic calorie-deficit diet tools.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** every F-NN and S-NN below is `done`.
- **Scope anchors:** FR-001, FR-002, FR-003, FR-004, FR-006, FR-007, FR-008, FR-009, FR-010, US-01.

## Vision recap

People on GLP-1 therapy (Ozempic, Mounjaro, Wegovy) in Poland face daily appetite suppression, muscle-mass loss risk, and recurring nausea days, with no dedicated tool linking a dose journal to therapy-aware meal planning. The key insight driving this product: the nutritional goal here is inverted from typical fitness apps — the point isn't restricting food, it's forcing enough protein intake despite a naturally low appetite, which generic calorie calculators don't address.

## North star

**S-03: User logs a dose and immediately sees today's cycle-day-matched meal plan, with a nausea toggle** — this is the exact flow PRD's `## Success Criteria / Primary` describes as the end-to-end proof the product works; it's also the PRD's only written user story (US-01).

> A reader-facing note on what "north star" means here: the smallest end-to-end slice whose successful delivery would prove the core product hypothesis — placed as early as its Prerequisites allow, because everything else (tapering plan, account deletion, dose reminders) only matters if this works.

## At a glance

| ID   | Change ID                  | Outcome (user can …)                                                                     | Prerequisites          | PRD refs                                              | Status |
| ---- | -------------------------- | ---------------------------------------------------------------------------------------- | ---------------------- | ----------------------------------------------------- | ------ |
| F-01 | profile-domain-foundation  | (foundation) minimal `profiles` extension (weight, goal weight, exclusions) with RLS     | —                      | FR-008, FR-009                                        | done   |
| S-01 | profile-weight-goal        | set their weight (and optional goal weight) in profile                                   | F-01                   | FR-009                                                | done   |
| S-02 | profile-dietary-exclusions | set basic dietary exclusions in profile                                                  | F-01                   | FR-008                                                | done   |
| S-03 | first-dose-to-mealplan     | log a dose and immediately see today's cycle-day-matched meal plan, with a nausea toggle | S-01, S-02             | US-01, FR-001, FR-002, FR-003, FR-004, FR-006, FR-007 | done   |
| S-04 | therapy-exit-tapering-plan | view a suggested tapering (dose step-down) schedule                                      | —                      | FR-010                                                | done   |
| S-05 | account-and-data-deletion  | permanently delete their account and all associated data                                 | S-01, S-02, S-03, S-04 | NFR (right to deletion)                               | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme                                        | Chain                                     | Note                                                                                                                                     |
| ------ | -------------------------------------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| A      | Core: profile → dose → meal plan → lifecycle | `F-01` → `S-01`, `S-02` → `S-03` → `S-05` | Must-have items sequenced first (main_goal=speed); north star `S-03` sits here; `S-01`/`S-02` can run in parallel.                       |
| B      | Therapy exit information                     | `S-04`                                    | Standalone, no shared prerequisite; blocked on the tapering-rule Unknown; joins Stream A at `S-05` (deletion also purges tapering data). |

## Baseline

What's already in place in the codebase as of `2026-09-23` (auto-researched + user-confirmed).
Foundations below assume these are present and do NOT re-scaffold them.

- **Frontend:** present — Astro 7 SSR + React 19 islands, shadcn/ui (`src/components/ui/`), Tailwind 4 (`astro.config.mjs`).
- **Backend / API:** present — Astro API route pattern established (`src/pages/api/auth/{signin,signup,signout}.ts`), uppercase HTTP-verb export convention per `CLAUDE.md`.
- **Data:** absent — no `supabase/migrations/` directory, no domain schema, no `src/types.ts`. Only Supabase's built-in `auth.users` exists; no dose/meal-plan/profile tables yet. Storage technology is confirmed as Supabase Postgres (per `tech-stack.md`) — only the domain schema itself is missing.
- **Auth:** present — `src/lib/supabase.ts` (SSR client), `src/middleware.ts` (session resolution + `PROTECTED_ROUTES` redirect), full signin/signup/signout flow + confirm-email page.
- **Deploy / infra:** present — `wrangler.jsonc` configured for Cloudflare Workers, GitHub Actions CI (lint+build), deploy plan documented in `infrastructure.md`.
- **Observability:** partial — Cloudflare Workers Logs enabled in `wrangler.jsonc` (`observability.enabled: true`, platform-level request logs only); no app-level error tracking or structured logging library in `package.json`. Not promoted to a Foundation — no PRD NFR requires it.

## Foundations

### F-01: Profile domain foundation

- **Outcome:** (foundation) `profiles` table extended with `weight`, `goal_weight`, and `dietary_exclusions` columns, with RLS policies scoped to the owning user. Not user-visible on its own.
- **Change ID:** `profile-domain-foundation`
- **PRD refs:** FR-008, FR-009, Access Control (per-user RLS pattern)
- **Unlocks:** S-01 (weight input), S-02 (dietary exclusions input) — and prevents two parallel `/10x-plan` runs from writing conflicting migrations to the same table.
- **Prerequisites:** — (Auth is present in baseline; no domain schema exists yet)
- **Parallel with:** S-04 (no shared prerequisite; neither blocks the other)
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Small, single-table schema change. Sequencing it before S-01/S-02 avoids a migration collision if both profile slices were planned independently in parallel.
- **Status:** done

## Slices

### S-01: User can set weight and optional goal weight in profile

- **Outcome:** user can enter their weight, and optionally a goal weight, in their profile.
- **Change ID:** `profile-weight-goal`
- **PRD refs:** FR-009
- **Prerequisites:** F-01
- **Parallel with:** S-02, S-04
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Small, isolated field, but load-bearing — the daily protein-target calculation (Business Logic) has no valid input without it, so this must land before S-03 can compute a real number rather than a placeholder.
- **Status:** done

### S-02: User can set basic dietary exclusions in profile

- **Outcome:** user can specify basic dietary exclusions in their profile (e.g. lactose intolerance, vegetarian/vegan).
- **Change ID:** `profile-dietary-exclusions`
- **PRD refs:** FR-008
- **Prerequisites:** F-01
- **Parallel with:** S-01, S-04
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Keep scope to the "basic exclusions" PRD explicitly names — PRD's `## Non-Goals` caps this well short of full medical-diet personalization; resist scope creep into a general dietary-preferences engine.
- **Status:** done

### S-03: User logs a dose and immediately sees today's cycle-day-matched meal plan, with a nausea toggle

- **Outcome:** user can log a dose/injection (drug, date), the app sets their therapy cycle day from it, and the same screen immediately shows today's meal plan (protein goal + concrete meals, respecting their exclusions) with a "nausea today" toggle that switches to a light/high-protein variant.
- **Change ID:** `first-dose-to-mealplan`
- **PRD refs:** US-01, FR-001, FR-002, FR-003, FR-004, FR-006, FR-007
- **Prerequisites:** S-01, S-02 (weight and exclusions must exist for the protein-goal and meal-filter calculation to be real, not a placeholder)
- **Parallel with:** S-04 (no shared prerequisite; neither blocks the other)
- **Blockers:** —
- **Unknowns:**
  - Exact, drug-dependent dosing-cycle schedules (Ozempic/Mounjaro/Wegovy) for FR-004 — Owner: user. Block: no (PRD Open Question #1 — can start with one drug's schedule; full three-drug accuracy needed before calling FR-004 complete).
- **Risk:** This is the largest slice by FR count, justified because it's the PRD's only written user story and the acceptance criteria explicitly forbid splitting it — the meal plan must appear atomically after the dose save, with no separate navigation step, so there is no smaller independently-shippable increment. NFR requires this to render within 1-2s of the save.
- **Status:** done

### S-04: User can view a suggested tapering (dose step-down) schedule

- **Outcome:** user can see a suggested schedule for gradually reducing their dose as they approach the end of therapy.
- **Change ID:** `therapy-exit-tapering-plan`
- **PRD refs:** FR-010
- **Prerequisites:** —
- **Parallel with:** F-01, S-01, S-02, S-03 (no shared prerequisite; independent of the profile/dose/meal-plan chain)
- **Blockers:** —
- **Unknowns:**
  - Concrete tapering rule/schedule for FR-010 — Owner: user, possibly needs a medically-informed consult. Block: yes (PRD Open Question #2 — FR-010 literally cannot be implemented without this rule).
- **Risk:** Blocked until the tapering rule is defined. Once resolved, implementation is low-risk since it's explicitly a static, informational schedule with no automatic dosing changes (PRD Socratic note: "bez automatycznej zmiany dawkowania").
- **Status:** done

### S-05: User can permanently delete their account and all associated data

- **Outcome:** user can delete their account and have all associated health data (doses, weight, exclusions, meal-plan history, nausea log, tapering view) permanently removed.
- **Change ID:** `account-and-data-deletion`
- **PRD refs:** NFR (right to erasure — "Użytkownik może trwale usunąć swoje konto wraz ze wszystkimi powiązanymi danymi na żądanie")
- **Prerequisites:** S-01, S-02, S-03, S-04 (needs the full set of domain tables to exist so deletion has a complete, non-partial inventory to purge)
- **Parallel with:** —
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Sequenced last on purpose — a deletion feature built before all domain tables exist risks leaving orphaned health data behind when new tables are added later, which is exactly the guardrail this NFR exists to prevent. Pulled forward ahead of S-04 on 2026-09-28 (S-04 still blocked); this pass only purges what exists today (`profiles`, `doses`) — S-04's future table is a tracked follow-up, not assumed-covered.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID                  | Suggested issue title                                                 | Ready for `/10x-plan` | Notes                                                                 |
| ---------- | -------------------------- | --------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------- |
| F-01       | profile-domain-foundation  | Extend profile schema: weight, goal weight, dietary exclusions (+RLS) | yes                   | —                                                                     |
| S-01       | profile-weight-goal        | Let user set weight and goal weight in profile                        | no                    | Blocked on F-01 landing first (avoid migration collision with S-02).  |
| S-02       | profile-dietary-exclusions | Let user set basic dietary exclusions in profile                      | no                    | Blocked on F-01 landing first (avoid migration collision with S-01).  |
| S-03       | first-dose-to-mealplan     | Dose log → cycle-day meal plan → nausea toggle (north star)           | no                    | Blocked on S-01 and S-02 (needs real weight/exclusions inputs).       |
| S-04       | therapy-exit-tapering-plan | Show suggested tapering schedule                                      | no                    | Blocked on Open Roadmap Question #2 (tapering rule undefined).        |
| S-05       | account-and-data-deletion  | Let user permanently delete account and all data                      | no                    | Blocked on S-01/S-02/S-03/S-04 (needs full table inventory to purge). |

This table is the clean handoff to Jira/Linear or any MCP-backed backlog. Include one row for every `F-NN` and `S-NN`. It should be compact enough to copy into issues, but it must not duplicate the detailed roadmap body.

## Open Roadmap Questions

1. **Jakie są dokładne, zależne od leku harmonogramy cyklu dawkowania (Ozempic / Mounjaro / Wegovy), na których opiera się FR-004?** — Owner: user. Block: S-03 (nie blokuje startu — może wystartować z jednym schematem — ale blokuje uznanie FR-004 za w pełni zaimplementowane dla wszystkich trzech leków).
2. **Jaki jest konkretny harmonogram/reguła stopniowego zmniejszania dawki dla FR-010 (plan wyjścia z terapii)?** — Owner: user, ewentualnie konsultacja z osobą o wiedzy medycznej. Block: S-04.
3. **PRD's `## Access Control` describes an Admin role (account review/disable) but no FR covers delivering that capability — add an FR before implementing, or explicitly defer it as a non-goal?** — Owner: user. Block: roadmap-wide (decides whether an admin-support slice/foundation belongs in this or a future milestone).

## Parked

- **Przypomnienie o kolejnej dawce (FR-005)** — Why parked: Priority nice-to-have; under `main_goal: speed` and `top_blocker: time` (hard deadline in 3 after-hours weeks), non-must-have work is deferred rather than sequenced late. Also needs Cloudflare Cron Triggers wiring (per `tech-stack.md`) not otherwise required by the north star.
- **Monitoring dostępności leku w aptekach** — Why parked: PRD `## Non-Goals` — requires scraping multiple pharmacy sites with no official API; a separate integration project outside the 3-week MVP.
- **Pełna personalizacja diet medycznych / konsultacje dietetyczne** — Why parked: PRD `## Non-Goals` — MVP scope is capped at the basic exclusions in FR-008; does not replace dietitian or physician advice.
- **2FA dla logowania (FR-002 wzmocnienie)** — Why parked: PRD Socratic note on FR-002 — consciously deferred to a post-MVP version, not a hidden omission.

## Milestone History

- **M-1: First usable dose-to-meal-plan flow** (`first-dose-to-mealplan-flow`) — closed 2026-10-05. A user can log a dose and immediately see a cycle-day-matched meal plan with a nausea toggle, backed by profile inputs and account deletion; the tapering schedule shipped with an unconfirmed placeholder rule.

## Done

- **F-01: (foundation) minimal `profiles` extension (weight, goal weight, exclusions) with RLS** — Archived 2026-09-24 → `context/archive/2026-09-24-profile-domain-foundation/`. Lesson: —.
- **S-01: set their weight (and optional goal weight) in profile** — Archived 2026-09-24 → `context/archive/2026-09-24-profile-weight-goal/`. Lesson: —.
- **S-02: set basic dietary exclusions in profile** — Archived 2026-09-28 → `context/archive/2026-09-27-profile-dietary-exclusions/`. Lesson: —.
- **S-03: log a dose and immediately see today's cycle-day-matched meal plan, with a nausea toggle** — Archived 2026-09-28 → `context/archive/2026-09-28-first-dose-to-mealplan/`. Lesson: —.
- **S-05: permanently delete their account and all associated data** — Archived 2026-10-05 → `context/archive/2026-09-28-account-and-data-deletion/`. Lesson: —.
- **S-04: view a suggested tapering (dose step-down) schedule** — Archived 2026-10-05 → `context/archive/2026-10-05-therapy-exit-tapering-plan/`. Lesson: —.
