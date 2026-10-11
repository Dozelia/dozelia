# Profile, Account Deletion and Tapering Plan Redesign — Plan Brief

> Full plan: `context/changes/redesign-profile-and-taper/plan.md`
> Decisions: `context/changes/redesign-profile-and-taper/decisions.md`

## What & Why

Roadmap slice S-25: users edit their profile, delete their account and read the tapering plan in the user-approved "sea teal on warm paper" design, with every interactive state handled. Account deletion is irreversible, so its confirmation must stay unmistakable; the tapering plan carries a medical disclaimer that must stay prominent and word-for-word unchanged.

## Starting Point

S-23 put the design base in place (approved tokens in `global.css`, self-hosted Source Sans 3, `Layout.astro`'s `colorScheme="system"` prop, solid `warning` and outlined `info/success/destructive` Alerts, a `touch` Button size). `/profile` and `/taper` still use the old `bg-cosmic` glass card with palette classes and an amber-tinted disclaimer. The profile islands import `FormField`, `SubmitButton` and `ServerError` from `src/components/auth/`, which S-24 is restyling in parallel. The profile's "Zapisywanie..." pending text never shows today (`useFormStatus` does not track a native form post).

## Desired End State

Both pages follow the OS light/dark preference and match the prototype in one 720 px column, with 16 px gutters at 360 px and touch targets of at least 44 px. The tapering disclaimer is a solid warning notice with icon and bold heading directly under the h1 in every state. The danger zone stands apart (destructive border, heading, button) and keeps the type-`DELETE` guard. Field errors are tied to their inputs. A before/after diff over 15 states shows identical text and identical form controls.

## Key Decisions Made

| Decision            | Choice                                                                                                         | Why (1 sentence)                                                         | Source       |
| ------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ------------ |
| Prototype copy      | Never used; existing constants, catalogue and page copy only                                                   | Binding note 1; proven by a sequential text diff                         | Design notes |
| Auth form pieces    | Profile-local field, field-error and message pieces in `src/components/profile/`; no `auth/` imports           | S-24 owns and restyles `auth/*`; decoupling avoids a merge-time surprise | Plan         |
| Delete confirmation | Keep type-`DELETE` + disabled button, restyled as the design's danger zone                                     | The prototype's two-step flow needs new words and is a weaker guard      | Plan         |
| Taper disclaimer    | Solid `warning` Alert, `role="note"`, under the h1, never busy or hidden                                       | Matches the prototype's warn banner and the warning-fill rule            | Design notes |
| Theme               | Existing `colorScheme="system"` prop; drop `bg-cosmic` from own pages only                                     | No edit to S-24-owned `Layout.astro`; S-26 deletes `bg-cosmic`           | Plan         |
| Empty/error states  | Only existing wording: no empty box, no taper errors; client errors tied via `aria-invalid`/`aria-describedby` | New states with new words are out of scope                               | Plan         |
| Loading state       | Pending after submit: profile shows existing "Zapisywanie...", delete disables, taper skeleton rows            | Server-rendered pages; same pattern as S-23                              | Plan         |
| Wording proof       | 15-state capture of stripped text and form-control attributes, before and after                                | Proves both wording and the form contract to the API routes              | Plan         |

## Scope

**In scope:**

- `src/pages/taper.astro`, `src/pages/profile.astro`
- `src/components/profile/ProfileForm.tsx`, `DeleteAccountForm.tsx` and new profile-local pieces
- Capture harness and 15-state before/after diff in the change folder

**Out of scope:**

- `Layout.astro`, `global.css`, existing `src/components/ui/*`, `src/components/auth/*`, entry screens (S-24)
- Widening the colour gate and deleting `bg-cosmic` (S-26)
- Site header, nav labels, renames, two-step delete, empty-schedule box, client taper errors, pl-PL dose formatting (FOLLOW-UPs)
- API, middleware, database, tapering rules

## Architecture / Approach

Server-rendered Astro pages; the taper page renders `Card`, `Alert`, `Button` statically and adds a small processed script for its pending state. The profile keeps its two `client:load` islands, now built on `ui/input`, `ui/button`, `ui/alert`, `ui/card` and `ui/checkbox` styled at the call site with token classes. A Node script captures stripped text and form controls per state against the local Supabase on port 4361.

## Phases at a Glance

| Phase                         | What it delivers                                                                      | Key risk                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 1. Baseline capture harness   | "Before" text and controls for 7 profile and 8 taper states                           | Must run before any source edit                                             |
| 2. Tapering plan page         | Redesigned page, solid disclaimer, styled selects and table, pending skeleton         | A moved text node breaks the diff; skeleton must never touch the disclaimer |
| 3. Profile and account delete | Redesigned page and islands, field-tied errors, real pending, danger zone, final diff | Islands' SSR text must match; Radix checkbox hit area and focus styling     |

**Prerequisites:** S-23 merged (done); local Supabase at 127.0.0.1:54321 with `.dev.vars` pointing at it; `SUPABASE_SERVICE_ROLE_KEY` set locally for account deletion.
**Estimated effort:** ~1–2 sessions across 3 phases.

## Open Risks & Assumptions

- S-24 may change `Alert`, `Button`, `Input` or `Card` in its slice; S-25 uses them as they are today, so the merge needs a visual re-check of both pages.
- Client-only states (field errors, saving, typing `DELETE`) are not visible to the curl capture; their wording comes from the unchanged catalogue and is checked by a human in the browser.
- Visual fidelity, hover/focus and both themes need a browser (NEEDS HUMAN CHECK during implementation).

## Success Criteria (Summary)

- Both pages read as the approved design in both themes and both widths, in every listed state.
- The tapering disclaimer and the deletion guard are present and unmistakable in every state, with byte-identical wording.
- Lint, unit tests (including the dashboard colour gate and copy gate), type check and build stay green, and only owned files change.
