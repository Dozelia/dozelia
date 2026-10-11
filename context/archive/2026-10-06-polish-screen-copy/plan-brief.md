# Every Screen in Polish — Plan Brief

> Full plan: `context/changes/polish-screen-copy/plan.md`
> Decisions log: `context/changes/polish-screen-copy/decisions.md`

## What & Why

Roadmap slice S-17 (MS-03): Dozelia is a Polish-language tool, but most screens are still English. This change makes every screen Polish — page language, titles, all copy in pages, components and the display constants they render — and adds an automated scan so new English strings fail the tests instead of slipping in.

## Starting Point

`lang="en"` in the layout; English titles, labels, buttons, validation messages, dashboard and taper copy, and inline English clinical disclaimers. Already Polish: PRD, meal seed data, `config-status.ts`. Nothing checks language today; `npm test` already runs in CI.

## Desired End State

Every page serves `lang="pl"` with a Polish title and Polish copy, dates in `pl-PL` with correct Polish plurals. Disclaimers live in pinned constants. `npm test` includes a repo-wide scan that fails with file:line on any English marker word outside a short allow-list.

## Key Decisions Made

| Decision                        | Choice                                                         | Why (1 sentence)                                                            | Source |
| ------------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- | ------ |
| Client-side validation messages | Translated here, not in S-18                                   | They live in components the S-17 scan covers; S-18 keeps API + Supabase.    | Plan   |
| Welcome page                    | Short Polish copy about shipped features only                  | A literal translation of starter marketing is still not product copy.       | Plan   |
| Allow-list                      | Dozelia, drug names, Supabase, `DELETE`, citation proper names | Roadmap asks for an explicit, short list; units are not markers.            | Plan   |
| `DELETE` token                  | Kept, surrounding text Polish                                  | It is an API and smoke-test contract; changing it collides with S-18 files. | Plan   |
| Scan mechanism                  | Vitest test with an English marker-word list                   | Runs in CI via `npm test`; no new tool or CI step.                          | Plan   |
| Clinical disclaimers            | Faithful translation, moved to constants pinned in tests       | No invented clinical content; lessons.md pinning rule.                      | Plan   |

## Scope

**In scope:** `src/pages/**/*.astro` (not `api/`), `src/components/**` (not `ui/`), `src/layouts/`, display constants in `src/lib/services/{mealplan,protein,cycle,taper}.ts`, `pl-PL` dates, Polish plurals, the scanner and its tests.

**Out of scope:** API error text and Supabase error mapping (S-18), emails (S-19), the `DELETE` token, i18n framework/locale switching, new clinical content, shadcn primitives, meal data.

## Architecture / Approach

A pure `findEnglishCopy(source, kind)` in `src/lib/copy-scan.ts` extracts user-visible text (template text, JSX text, string literals; skips classes, URLs, ids, imports) and flags whole-word English markers minus `COPY_ALLOW_LIST`. Fixture tests pin its behaviour; a repo test runs it over the in-scope files once translation is done.

## Phases at a Glance

| Phase                                     | What it delivers                                            | Key risk                                                    |
| ----------------------------------------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| 1. English-copy scanner                   | Tested scanner, not yet wired to the repo                   | False positives on Polish words shared with English         |
| 2. Layout, home, navigation, auth         | `lang="pl"`, Polish public and auth screens, plural helper  | S-18 edits the same auth forms in parallel (merge conflict) |
| 3. In-app screens, constants, disclaimers | Polish dashboard/profile/taper, pinned disclaimer constants | Translation drifting from the clinical meaning              |
| 4. Repo-wide gate                         | `npm test` fails on new English copy                        | Glob too narrow and silently passing                        |

**Prerequisites:** none (local Supabase for the signed-in curl checks).
**Estimated effort:** ~1–2 sessions across 4 phases.

## Open Risks & Assumptions

- Polish wording of clinical disclaimers needs a native-speaker check (listed under NEEDS HUMAN CHECK).
- S-18 runs in the same wave and touches auth forms; ownership split is recorded as a FOLLOW-UP.
- `?error=` text stays English until S-18 lands.

## Success Criteria (Summary)

- A user reads every screen, title, label, date and disclaimer in Polish.
- Adding an English string to any page or component makes `npm test` fail with file and line.
