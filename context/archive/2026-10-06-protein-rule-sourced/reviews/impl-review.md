<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Protein rule with its source

- **Plan**: context/changes/protein-rule-sourced/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-06
- **Verdict**: APPROVED
- **Findings**: 0 critical, 0 warnings, 1 observation

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence

- Plan drift: every planned change matches. `protein.ts` exports a frozen `PROTEIN_RULE` (1.2 g/kg, advisory source, 0.83 g/kg Polish RDA + source) and `proteinGoalForWeight`. `mealplan.ts` no longer exports the function. The dashboard imports from `protein.ts` and renders the card text in the order the plan sets. `protein.test.ts` pins both values, both URLs and the weight table. No EXTRA changes.
- Automated, re-run 2026-10-06: `npm test` 60/60 pass; `npm run lint` clean; `npx astro check` 0 errors/warnings/hints; `npm run build` passes. The grep for the rule literal matches only `src/lib/services/protein.ts`. The template grep for `1.2|0.83|PMC12264624|pzh.gov.pl` returns nothing.
- Rendered markup checked in `dist/server`: the compiler emits `(<a …>…</a>).` and `Source: <a …>…</a>.`, so the text has no stray spaces around the links.
- Clinical statements checked against `context/foundation/protein-rule-sources.md`, all supported: the 1.2 g/kg rule (What the app takes §1); the source label and URL (source 1); the 0.83 g/kg Polish adult RDA (source 4); "sources base this target on adjusted body weight for people with obesity; this app uses your actual weight" (§2, Known limitation); "general guidance from published sources… not reviewed by a dietitian" (file header); the code comment "Sourced from published guidance; NOT reviewed by a dietitian" (file header). The UI shows no figure that is missing from the sources file. The 1.6 and 2.0 bounds are not shown.
- Manual: 1.6, 2.6 and 2.7 are backed by curl evidence in decisions.md. 2.8 (browser, phone width + new-tab links) is pending and listed under NEEDS HUMAN CHECK.

## Findings

### F1 — Required disclaimer and source text on the card is not pinned by any automated check

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/dashboard.astro:170-203
- **Detail**: The tests pin the numbers and URLs in `PROTEIN_RULE`, but nothing fails if a later edit drops "not been reviewed by a dietitian", the source link or the adjusted-weight sentence from the card. Only a manual curl verifies them. The same class was raised in meal-plan-dietitian-notice impl-review F2 ("No automated render test for the notice"), so it recurs.
- **Fix**: Keep the required wording as exported constants in `src/lib/services/protein.ts`, render them from there and pin them in `protein.test.ts`.
- **Decision**: ACCEPTED-AS-RULE: Pin required clinical disclaimer wording with an automated check (lesson only; the code is unchanged in this slice)
