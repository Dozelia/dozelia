# Sources: documents

- documents: 2 requirements, 61 narrative (5 open change folders + 56 archived changes + roadmap), 4 reference, 7 engineering

## Domain documents

| path                                                                                                                   | kind         | what it is about                                                                                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `context/foundation/prd.md`                                                                                            | requirements | product requirements: vision, persona, success criteria, user story, functional and non-functional requirements, business logic, access control, non-goals, open questions |
| `context/foundation/shape-notes.md`                                                                                    | requirements | shaping notes written before the PRD (problem, scope decisions)                                                                                                            |
| `context/foundation/roadmap.md`                                                                                        | narrative    | milestones and slices, with their status, 2026-09 to 2026-11                                                                                                               |
| `context/archive/*/` (56 folders)                                                                                      | narrative    | one folder per delivered change: change.md, research, plan; names describe the feature or proof delivered                                                                  |
| `context/changes/{post-flow-analysis,rebrand,deployment,bootstrap-verification}/`                                      | narrative    | open or unarchived changes                                                                                                                                                 |
| `context/foundation/protein-rule-sources.md`                                                                           | reference    | literature sources for the daily nutrition-target rule and which values the app takes from them                                                                            |
| `README.md`                                                                                                            | reference    | project overview and setup                                                                                                                                                 |
| `AGENTS.md`, `CLAUDE.md`                                                                                               | reference    | agent instructions; describe architecture, conventions and a one-paragraph product summary                                                                                 |
| `context/foundation/design-brief*.md` (3)                                                                              | reference    | UI/visual design briefs, including screen copy                                                                                                                             |
| `supabase/templates/`                                                                                                  | reference    | Polish transactional email templates                                                                                                                                       |
| `context/foundation/test-plan.md`                                                                                      | engineering  | risk map with user-visible failure scenarios and protection status — read for rules                                                                                        |
| `context/foundation/lessons.md`                                                                                        | engineering  | team rules register — read for rules                                                                                                                                       |
| `context/foundation/tech-stack.md`, `infrastructure.md`                                                                | engineering  | stack and hosting decisions                                                                                                                                                |
| `context/map/`, `context/changes/post-flow-analysis/research.md`, `context/archive/2026-12-05-refactor-opportunities/` | engineering  | earlier structural analyses (repo map, flow research, refactor ranking) — read for rules only, not as conclusions                                                          |

## Product goals

- Vision — `context/foundation/prd.md:28-31`: "Kluczowy insight: cel żywieniowy w tej terapii jest odwrotny niż w typowych aplikacjach fitness — nie chodzi o ograniczanie jedzenia, tylko o wymuszenie wystarczającej podaży białka mimo naturalnie niskiego apetytu, czego generyczne kalkulatory kaloryczne i plany dietetyczne nie adresują."
- Primary success criterion — `context/foundation/prd.md:44-47`: "Cały przepływ pierwszej sesji działa end-to-end bez błędów: użytkownik zakłada konto, zapisuje pierwszą dawkę/iniekcję, widzi dzisiejszy jadłospis dopasowany do dnia cyklu terapii (cel białka + konkretne posiłki), i może oznaczyć „dziś nudności", co przełącza jadłospis na wariant lekkostrawny/wysokobiałkowy."
- Secondary — `context/foundation/prd.md:51`: "Przypomnienie o kolejnej dawce faktycznie dociera do użytkownika."
- Guardrails — `context/foundation/prd.md:55-58`: health data of one user never visible to another account; "Błędny lub podwójny wpis dawki da się skorygować bez trwałego rozjechania się dnia cyklu terapii i powiązanego jadłospisu."
- Non-goals — `context/foundation/prd.md:171-179`: no pharmacy stock monitoring; no full medical diet personalisation or dietitian consultation (only basic exclusions).

## Change goals

Each archived `change.md` states the goal of one change; not used to judge the Core.

## Limitations

- The PRD is `status: draft`, version 1, written for a 3-week MVP; later scope (weight log, timeline, doctor summary, share links, taper) appears in the roadmap and archived changes, not in a revised PRD.
- No domain expert review; the nutrition rule source file states it is a literature check, not a clinician review.
