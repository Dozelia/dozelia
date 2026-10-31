# Entry screens in the round 2 design — Plan Brief

> Full plan: `context/changes/entry-screens-r2/plan.md`
> Decisions: `context/changes/entry-screens-r2/decisions.md`

## What & Why

Roadmap slice S-53: the user can sign in, sign up, confirm their email and see the home page in the round 2 design, showing only the "Dozelia" brand and never the signed-in navigation. Content is frozen: the only wording-level change is the confirm-email emoji becoming an icon.

## Starting Point

The four pages already carry the round-1 design (S-23). The auth pages have no header and no brand; home has a Topbar with "Nie jesteś zalogowany" and two buttons but no brand; confirm-email shows "✅" / "📧". S-46 moved the signed-in pages into `AppShell.astro` and already tests that these public pages stay out of it.

## Desired End State

Sign-in, sign-up and confirm-email open with a card-coloured bar holding the centred "Dozelia" brand (link to `/`). Home's Topbar starts with the same brand. Confirm-email shows a primary-coloured `Mail` (production) or `CircleCheck` (dev) icon. Every other word, form attribute, field error and the missing-config notice are byte-identical, proven by a before/after text capture.

## Key Decisions Made

| Decision                       | Choice                                                                     | Why (1 sentence)                                                               | Source       |
| ------------------------------ | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------ |
| Emoji and "Informacja" Unknown | Emoji → lucide icon; "Informacja" dropped                                  | Roadmap recommendation, confirmed by the orchestrator.                         | Orchestrator |
| "Informacja" label             | No code change; pinned by the capture                                      | The app's home banner already has no label; only the round-1 prototype had it. | Plan         |
| Auth chrome                    | New `AuthHeader.astro` with centred `Brand.astro`                          | Prototype chrome `min`; one component for three pages.                         | Plan         |
| Home chrome                    | Brand added at the left of the existing `Topbar.astro`                     | Prototype chrome `out`; README says keep Topbar's existing text.               | Plan         |
| Brand look                     | Text only, same classes as the shell brand; no ringed-dot mark             | Matches the real app's S-46 shell, not the prototype.                          | Plan         |
| Signed-in home                 | Topbar's e-mail / "Panel" / "Wyloguj się" branch unchanged                 | Existing text, not the shell navigation; wording is frozen.                    | Plan         |
| Missing-config notice          | `Layout.astro` and `config-status.ts` untouched                            | Text must come from `config-status.ts` and stay byte-identical.                | Orchestrator |
| Forms                          | React auth forms untouched (icons, error position, attributes)             | Form attributes must stay byte-identical; forms already match round 1.         | Plan         |
| Regression guard               | New repo test: brand-only chrome, no emoji in `.astro`/`.tsx` under `src/` | Tree-walking scan covers new files, like the colour scan.                      | Plan         |
| Wording proof                  | S-46 harness adapted to 8 public states (dev) + confirm-email (preview)    | Follows S-46; preview needed for the production confirm-email variant.         | Orchestrator |

## Scope

**In scope:**

- `src/components/Brand.astro`, `src/components/AuthHeader.astro` (new)
- `src/pages/auth/signin.astro`, `signup.astro`, `confirm-email.astro`
- `src/components/Topbar.astro` (brand + `<header>` landmark)
- `src/lib/entry-screens.repo.test.ts` (new)
- Capture harness and before/after text under `context/changes/entry-screens-r2/baseline/`

**Out of scope:**

- Auth API routes, middleware, `AppShell.astro`, `Layout.astro`, `navigation.ts`, `config-status.ts`, `Banner.astro`, tokens, React auth forms
- Disabling home CTAs or moving the missing-config notice (FOLLOW-UPs)
- `/shared/[token]` (S-51)

## Architecture / Approach

Pure Astro markup. `Brand.astro` is a single link reused by `AuthHeader.astro` (auth pages) and `Topbar.astro` (home). The confirm-email `content` object swaps its `emoji` string for a lucide icon component. No React, data, API or auth change.

## Phases at a Glance

| Phase                                  | What it delivers                                                | Key risk                                                   |
| -------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------- |
| 1. Baseline capture                    | Harness + "before" text for 8 dev states and prod confirm-email | Must run on clean `src/`, port 4371, shared local Supabase |
| 2. Brand header and confirm-email icon | Brand on four pages, icon swap, repo test                       | Accidentally touching form markup or the notice            |
| 3. After capture and proof             | Diffs, HTML checks, smoke, evidence in `decisions.md`           | Browser-only visual checks stay with a human               |

**Prerequisites:** S-46 merged (done); local Supabase running at 127.0.0.1:54321; `.dev.vars` with local keys.
**Estimated effort:** ~1 session across 3 small phases.

## Open Risks & Assumptions

- The round 2 prototype is "proposed" until the user's browser review; the visual result needs a human check at 360 px and desktop, light and dark.
- The missing-config notice is proven unchanged by an empty diff of its source files, not by rendering, because rendering needs a server without Supabase env.
- Adding the brand changes full-page text by one "Dozelia" line per state; this is the slice's outcome, not a wording change.

## Success Criteria (Summary)

- Each entry screen shows the brand and no signed-in navigation; confirm-email shows an icon instead of an emoji.
- `<main>` text is identical before and after except the removed emoji; forms and the notice are unchanged.
- Tests, lint, type check, build and smoke are green.
