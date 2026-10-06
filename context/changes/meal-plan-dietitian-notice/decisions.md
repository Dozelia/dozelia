# Decisions — meal-plan-dietitian-notice (unattended run)

- plan — Does the complexity assessment (LOW, 2 questions) match expectations? → "⭐ Recommended: 2 questions (Recommended)" — single-file wording/placement change, settled by roadmap S-11 and PRD Non-Goals.
- plan — What should the meal-plan notice say? → "⭐ Recommended: Extend the existing notice with the PRD Non-Goal sentence (Recommended)" — wording is lifted from PRD `## Non-Goals` ("nie zastępuje porady dietetyka ani lekarza"), so no new medical content is invented; keeps the already-true "not reviewed by a dietitian" sentence.
- plan — Where should the notice sit in the meal plan? → "⭐ Recommended: One notice at the top of the meal-plan block (Recommended)" — one notice above the protein goal covers the goal, the nausea toggle and every meal-list state (with meals, empty, nausea on) without adding a second box (roadmap risk: clutter).
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — one phase is enough for a single-template change.

FOLLOW-UP: roadmap M-3 "Starting point" says neither dashboard notice mentions a dietitian, but the meal-plan notice at `src/pages/dashboard.astro:205-206` already says "have not been reviewed by a dietitian" — the roadmap text is slightly stale; the actual gap is the missing "does not replace a dietitian or doctor" statement.

- plan-review — F1 grep criterion fragile to prettier line wrapping → fix applied (whitespace-normalised grep) — avoids false failure of 1.5.
- plan-review — F2 plan dropped existing "Follow your prescriber's and dietitian's guidance" sentence → kept it in the notice text (safer option) — removing existing safety wording is out of scope.
- plan-review — Overall verdict SOUND after fixes; no triage questions needed beyond these.
- implement — Phase 1 exec mode (delegate vs in context) → in context — two small edits in one file; a subagent would cost more than it saves (deliberately deviates from the "(Recommended)" label).
- implement — Phase-end manual confirmation gate → not waited on (unattended) — manual rows 1.6–1.9 left unticked.
- implement — Gates: `npm run lint` first failed on the fresh worktree (22 unresolved `import.meta.env` errors from missing generated `.astro` types); it passes after `npx astro check` generated them. astro check 0 errors, npm test 53 pass, build OK, grep count = 1.
- implement — Roadmap S-11 flipped to in-progress (roadmap.md was already dirty from planning; committed with this slice).

NEEDS HUMAN CHECK: 1.6 notice above protein goal with meals; 1.7 notice with empty meal list; 1.8 notice with `?nausea=1`; 1.9 visual check in browser. No runtime verification was possible: no .dev.vars/.env and no Supabase CLI in this worktree, so a signed-in dose+weight user could not be rendered. The notice is unconditional inside `showPlan`, outside the `filteredMeals`/nausea branches.

- impl-review — Proceed option after report → Triage findings now (auto) — only 2 OBSERVATIONs, both SKIPPED per triage rule (not a class already in lessons.md or another review; F1 is a human check, F2 an explicit plan non-goal). 0 CRITICAL, 0 WARNING; nothing accepted as risk.
- impl-review — Gates re-run: astro check 0 errors, lint clean, npm test 53 pass, build OK, grep = 1.
- orchestrator verification — rows 1.6 and 1.8 → verified at runtime on a local preview against local Supabase (signed-up throwaway user, weight 80, Ozempic dose today): `/dashboard` and `/dashboard?nausea=1` each contain exactly one "Informational only" notice with "does not replace advice from a dietitian or doctor", placed before the protein goal. Row 1.7 → NOT verified: the seed never yields an empty list even with vegan + lactose + gluten-free + nausea. Row 1.9 → browser-only. NEEDS HUMAN CHECK remains: 1.7, 1.9.
