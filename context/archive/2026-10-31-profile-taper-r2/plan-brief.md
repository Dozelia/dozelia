# Profile, account deletion and tapering plan in the round 2 design — Plan Brief

> Full plan: `context/changes/profile-taper-r2/plan.md`

## What & Why

Roadmap slice S-52: `/profile` (with the account-deletion "Strefa niebezpieczna") and `/taper` are brought in line with the round-2 design and the page rhythm of the other round-2 screens. Their content stays the same. Nothing changes in the deletion flow, the tapering disclaimer, the ladders or the decimal comma.

## Starting Point

S-25 already restyled both pages to round 1, and S-46 put them inside the shell. The shell also applies the larger desktop h1. Cards, checkbox rows, the danger zone and the schedule table already match round 2. What remains: the S-49 `<main>` rhythm, 12 px of extra space above the danger zone, and two lookups that fail silently.

## Desired End State

Both pages use the same `<main>` as `/summary`. The danger zone stands slightly apart from the profile card. A repo test pins the DELETE gate, the disclaimer constant, the decimal-comma formatting and the absence of back links and prototype text. A before/after text capture of 12 states shows no wording change.

## Key Decisions Made

| Decision                  | Choice                                                                       | Why (1 sentence)                                                                           |
| ------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `EmptyState.astro`        | Not used                                                                     | It is not on this branch (S-48 unmerged), and neither screen has an empty state in round 2 |
| Page rhythm               | S-49 `<main>` classes at 720 px                                              | Same family as `/summary`; width and gap equal the prototype `.page`                       |
| Back link on tapering     | Not added                                                                    | Round 2 hides it, and the shell is the navigation                                          |
| Busy state                | Keep disabling only the submit button                                        | Disabled selects or inputs would drop their values from the request                        |
| Protein consent statement | Stays a separate `<p>` linked by `aria-describedby`                          | Same text, shorter accessible name, identical capture                                      |
| DELETE confirmation       | `DeleteAccountForm.tsx` and `/api/account/delete` untouched, gate pinned     | The slice notes freeze it; the client gate had no test                                     |
| Lookup failures           | Log code and message (skip `PGRST116` "no profile row"); fallbacks unchanged | lessons.md rule; no visible change                                                         |

## Scope

**In scope:** `profile.astro` and `taper.astro` page rhythm, danger-zone spacing, lookup logging, `profile-taper.repo.test.ts`, the before/after wording proof.

**Out of scope:** shell, navigation, tokens, `global.css`; API routes, deletion logic, error codes and wording; taper service and formatting; the prototype's client validation, empty-schedule box, input disabling and back link; entry screens (S-53).

## Architecture / Approach

Astro class changes with tokens only, two server-side log lines, and one source-reading Vitest repo test. The S-49 capture harness is adapted to 12 profile and tapering states on port 4361 and diffed before and after.

## Phases at a Glance

| Phase                         | What it delivers                                               | Key risk                                          |
| ----------------------------- | -------------------------------------------------------------- | ------------------------------------------------- |
| 1. Baseline capture           | "Before" text of 12 states from unmodified source              | Capture taken after an edit, so the proof is void |
| 2. Profile and tapering pages | Round-2 rhythm, danger-zone spacing, lookup logging, repo test | Touching the DELETE gate or the dose formatting   |
| 3. Wording proof              | After-capture, empty diff, all gates, no diff in frozen files  | Wording drift that only the diff catches          |

**Prerequisites:** S-46 merged (done); local Supabase on 127.0.0.1:54321 (shared, never start/stop/reset); dev server on port 4361; `.dev.vars` with local keys.
**Estimated effort:** under one session across 3 phases.

## Open Risks & Assumptions

- The visual change is small, because S-25 already did most of the work. The prototype comparison is a human check.
- The slice notes say S-48 is merged, but it is not on this branch. This is recorded as a FOLLOW-UP for the orchestrator.
- Browser-only checks (layout, the DELETE button state while typing, the busy skeleton, Back) remain for a human.

## Success Criteria (Summary)

- Both screens use the round-2 rhythm on a phone and on desktop, in light and dark.
- Deletion still requires exactly "DELETE". The disclaimer and the doses read as before ("7,5 mg"), and the text diff is empty.
- Tests, lint, `astro check`, build and smoke all pass, and the frozen files have no diff.
