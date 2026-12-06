---
title: "Architecture report: Dozelia"
created: 2026-12-06
type: architecture-report
inputs:
  - context/map/repo-map.md
  - context/changes/post-flow-analysis/research.md
  - context/archive/2026-12-05-refactor-opportunities/research.md
  - context/archive/2026-12-05-refactor-opportunities/plan-brief.md
  - context/domain/domain-distillation.md
  - context/domain/02-invariant-aggregate-refactor.md
  - context/domain/03-anti-corruption-layer.md
---

# Architecture report: Dozelia

## 1. Project

All four inputs come from **one repository, Dozelia**. It is a Polish-language companion for GLP-1 therapy: a dose journal with a per-drug cycle day, a protein-first meal plan with a nausea mode, a weight log, a taper schedule, and a doctor summary with revocable share links.

- **Stack:** Astro 7 SSR on Cloudflare Workers, React 19 islands, Supabase (Auth + Postgres with RLS), zod, Vitest, pgTAP, Playwright.
- **Scale:** 84 non-test source files under `src/`, about 6,800 lines, 12 migrations, and 374 non-merge commits since 2026-09-22. One author; most commits are agent-run (`context/map/repo-map.md` §2, §7).
- **Artifacts:**
  - repo map: `context/map/`;
  - feature research: `context/changes/post-flow-analysis/`;
  - refactor ranking and plan: `context/archive/2026-12-05-refactor-opportunities/`;
  - domain notes: `context/domain/`.

## 2. Repository map

- **Where work and risk sit.** Two thirds of the commits are process documents; only 134 touch product code. In the code, work concentrates on the "today" dashboard, the dose log and the test infrastructure, and since November it has moved almost entirely to test hardening (`repo-map.md` §1, §2).
- **Five risk zones**, each backed by two independent signals:
  1. dose logging and cycle day: the highest fix share at 19%, and the only regression after a merge;
  2. clinical values that shipped as placeholders;
  3. `dashboard.astro`, the hotspot at 445 lines and 32 commits, with no unit tests on its data loading;
  4. a hand-synced list of protected routes;
  5. production access held by one person (`repo-map.md` §4).
- **Layers are clean where a tool can see them.** There are no upward imports, and services take the Supabase client only as a type. However, SQL ↔ TypeScript has no graph, and `src/types.ts` is hand-written, so schema drift is invisible (`repo-map.md` §3).
- **Things that look dangerous but are not:** `errors.ts` with 32+ importers is a text registry by design, and smoke churn follows the "feature plus smoke step in one commit" convention (`repo-map.md` §4b).

## 3. Feature analysis: the dose write flow

- **What was studied and why.** The three dose write routes: `POST /api/doses`, `/update` and `/delete`. The flow goes from `DoseLogForm.astro` through `src/pages/api/doses*.ts` and `src/lib/services/doses.ts`, and back to `dashboard.astro`. The map ranks this zone #1 (`post-flow-analysis/change.md`).
- **The flow in brief.** Each route runs `formData` → zod → Supabase client → `locals.user` → one write that sets or filters `user_id` → a logged error or a `?success=` redirect. The dashboard then re-reads the doses and recomputes the cycle day, meal phase, protein target and meals on every request. No state is stored (`research.md` Summary).
- **Technical debt, top three:**
  1. **Dashboard read failures look like "no doses".** ast-grep found exactly 6 reads in the repo that drop `error`, all at `dashboard.astro:57-62` (rule S8).
  2. **The only "not in the future" check for dose dates is untested zod.** There is no database CHECK and no test references `DoseFieldsSchema` (S12, S18).
  3. **Five hand-synced seams with no tool guarding them:** form names ↔ zod ↔ columns, codes ↔ registry, the SQL drug CHECK ↔ `DRUGS`, the trigger ↔ error mapping, and the share SQL ↔ columns (`research.md` "Three lenses").

  ast-grep also confirmed that `profile.ts` is the one update route that reports success when 0 rows change (S5).

## 4. Refactor plan

- **What is being refactored.** Candidate C1, out of 8: the dashboard's six reads move into a tested `src/lib/services/dashboard.ts` loader (`loadDashboard`). Each failed read is logged, one alert explains the gap, and sections whose data is missing no longer pretend to be empty (`refactor-opportunities/plan-brief.md`). It was implemented and archived on 2026-12-06 (commits p3–p5).
- **What is deliberately not done:**
  - the dashboard template split (C2, deferred);
  - API auth in middleware (C4, rejected: it changes the response contract);
  - typed success codes (C6) and a shared dose ordering (C8), both rejected as refactors;
  - route-skeleton dedup (C3, rejected in favour of tests);
  - load failures on `/weight` and `/profile`;
  - any route, migration or RLS change.

  Ranked next: generated DB types (C7), then moving the formatters (C5).

- **Phases and how each was verified:**
  1. The test harness can fail one of two reads on a table. Verified automatically with a harness self-test.
  2. Verbatim move plus a characterization test for each failed read. Automatic: unit tests, with E2E as the net.
  3. Log every failed read. Automatic: asserted `console.error`.
  4. Failure flags and the visibility helper, switched off. Automatic: unit tests.
  5. Switch on the alert and visibility. Automatic: unit tests plus the hierarchy repo-scan and E2E. Manual: a failure forced on local Supabase with `revoke select`.

## 5. The domain

- **Shared vocabulary.** The key terms are dawka, dzień cyklu terapii, jadłospis, cel białka, wykluczenia żywieniowe, and link do udostępnienia. Three of the 33 Core and Supporting terms are missing in code: the reminder, the Admin role, and "dane zdrowotne" as a concept. The main mismatches between the documents and the code:
  - "dawka" means both an injection event and an mg strength;
  - "waga" has three meanings;
  - the taper screen has two names;
  - goal weight is stored, but nothing reads it.

  Of 14 drift rows, 4 are fixed in code, 2 by updating the documents, and 8 need a product decision (`domain-distillation.md`).

- **Rule #1 and its aggregate.** "The meal plan respects the profile's exclusions and the doctor's protein opt-out, and both change only by deliberate edit". It belongs to a `ProfileSettings` aggregate. Today this rule is broken: a failed `/profile` read renders an empty form whose save clears both settings, and a 0-row update reports success. The plan adds a database-stamped `updated_at` version and checks it in the same `UPDATE` as the write, with named errors (`02-invariant-aggregate-refactor.md`).
- **The leaking dependency.** Supabase. Only 4 non-test files import the package, but its API, error codes and `User` type reach 33 files across 8 layers: infra, registry, services, middleware, ambient types, routes, pages, and one component. The plan puts narrow domain ports behind one adapter. Success means calls like `.from(` and `.auth.` and the vendor error codes appear only in the adapter folder, enforced by a repo-scan test (`03-anti-corruption-layer.md`).
- **The thread running through all four artifacts.** A failed read rendered as a believable "nothing" was first a dashboard debt item in the flow research. It was then the refactor that shipped. The domain analysis found it again at `/profile`, where it actively breaks a Core rule.

## 6. Decisions that belong to me

- **Ranking vs choice.** The ranking was the agent's proposal; I chose C1 alone and kept C7 and C5 for later. C1 is the only candidate with a wrong state a user can see (`plan-brief.md`, Key Decisions).
- **Fallbacks.** In plan review I accepted one exception to "no false empty state": the nausea toggle stays unticked when its read fails, as does the recorded profile-weight fallback. I rejected a per-section error message in favour of one alert.
- **Priorities.** Earlier I set the test priorities: data leaks first, then the browser gap. That decision is why isolation and share-link proofs came before the refactor (`context/foundation/test-plan.md` §8).
- **Where domain notes live.** The domain plans stay in `context/domain/` as planning input, while the glossary goes into `docs/domain/`, the project's single domain knowledge base.
- **Still mine to settle.** The open questions are not settled by any artifact: which drug drives the cycle when two are logged (Q-01), whether consent must be recorded (Q-04), and whether the reminder and Admin stay in the PRD (Q-06, Q-07).
