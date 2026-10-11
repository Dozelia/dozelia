# Dashboard Redesign — Plan Brief

> Full plan: `context/changes/dashboard-redesign/plan.md`
> Decisions: `context/changes/dashboard-redesign/decisions.md`

## What & Why

Roadmap slice S-23: users get the dashboard in the user-approved "sea teal on warm paper" design from S-22, with every interactive state handled. The dashboard carries the safety notices and the protein target, so the redesign must keep every notice visible in every state and keep the wording exactly as it is today.

## Starting Point

S-21 left a dark, single-card dashboard drawn only from tokens and shadcn components, with placeholder token values and a colour-scan gate. It uses `--warning` as a text colour and tint, which the approved design forbids. The approved design is saved in `context/design/ui-redesign/` (tokens in oklch, prototype source, binding notes).

## Desired End State

The dashboard looks like the approved prototype in light and dark (following the OS), in one column at 360 px and two columns on desktop, with Source Sans 3 served from the app's own assets. Default, hover, focus-visible, disabled, error, empty and loading states work, as do nausea on, withheld protein, overdue dose and long meal names, with touch targets of at least 44 px. A before/after text diff over 12 states shows the wording and its order did not change.

## Key Decisions Made

| Decision                | Choice                                                                                                               | Why (1 sentence)                                                                      | Source       |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ------------ |
| Token mapping           | Approved values onto existing names; add only `--radius-pill` and `--font-sans`                                      | Binding note 4; the derived radius scale already equals the design                    | Design notes |
| Prototype copy          | Never used; existing constants and page copy only                                                                    | Binding note 1; wording proven by a sequential text diff                              | Design notes |
| Warning                 | Solid `bg-warning text-warning-foreground` with icon and label only                                                  | Binding note 2; yellow is too light as text                                           | Design notes |
| Font                    | Self-host `@fontsource-variable/source-sans-3`                                                                       | No third-party request from a health app, works offline, small cost                   | Plan         |
| Light/dark              | Follow OS preference on the dashboard only, via an optional Layout prop and an inline head script                    | A toggle would need new words; other pages stay untouched                             | Plan         |
| Layout vs wording order | Keep today's DOM order; two columns via grid areas over contiguous groups                                            | A reordered page would break the strict text diff                                     | Plan         |
| Site header             | Not built; FOLLOW-UP                                                                                                 | Needs new nav labels and touches every screen                                         | Plan         |
| Loading state           | Pending state after submit: busy form, disabled buttons, skeleton over protein figure and meals on the nausea reload | The page is server-rendered; this is its only loading moment, and it keeps the layout | Plan         |
| Shared components       | Restyle Alert variants (dashboard-only); add a Button touch size; no default changes                                 | Auth pages render Button and stay out of scope                                        | Plan         |
| Notice treatment        | Disclaimers `info`; overdue, long gap, withheld `warning` fill; messages outlined success/destructive                | Follows the prototype's notice classes                                                | Plan         |

## Scope

**In scope:**

- `global.css` token values, `--radius-pill`, `--font-sans`; self-hosted font
- System light/dark for the dashboard (`Layout.astro` optional prop)
- `dashboard.astro`, `DoseLogForm.astro`, `alert.tsx`, `button.tsx` (new size), `Banner.astro` warning variant
- Text-capture harness and 12-state before/after diff
- Warning guard in the dashboard gate; `.design-sync/conventions.md`; one sentence in `CLAUDE.md`

**Out of scope:**

- Other screens (S-24, S-25) and widening the scan (S-26)
- Site header, theme toggle, client-side date message, any new wording
- API, database, server islands, visual-regression tooling, Claude Design re-sync

## Architecture / Approach

Server-rendered Astro page with statically rendered React components (no hydration). Tokens in `global.css` drive every colour; the dashboard sets `dark` on `<html>` from `prefers-color-scheme` before first paint. The page keeps its DOM order in three contiguous groups placed by CSS grid. A small deferred script adds the pending and skeleton state on form submits. A Node script captures stripped page text per state against the local Supabase for the wording diff.

## Phases at a Glance

| Phase                                      | What it delivers                                                                                         | Key risk                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1. Baseline, tokens, font, theme, variants | "Before" text for 12 states; approved tokens; self-hosted font; OS theme; Alert/Button/Banner treatments | Capture-day date drift against the S-21 baseline; font package family name |
| 2. Dashboard in the approved design        | Redesigned page and form with all states, pending skeleton, "after" diff                                 | A moved text node breaks the diff; skeleton must never cover a notice      |
| 3. Guard and docs                          | Warning guard test, corrected conventions, agent rule                                                    | Guard regex must allow `text-warning-foreground`                           |

**Prerequisites:** S-22 approved design in the repo (done); local Supabase running at 127.0.0.1:54321 with `.dev.vars` pointing at it; npm registry access for the font package.
**Estimated effort:** ~2 sessions across 3 phases.

## Open Risks & Assumptions

- The token values and font apply app-wide, so other screens change colour and font before their own slices (accepted; FOLLOW-UP).
- The two-column desktop grid keeps DOM order, so on desktop the repeat dose form sits under the cycle card while focus reaches it after the plan block; recorded for the human check.
- Visual fidelity, contrast in the browser, hover/focus and the no-layout-shift skeleton need a human in a browser (NEEDS HUMAN CHECK during implementation).

## Success Criteria (Summary)

- The dashboard reads as the approved design in both themes and both widths, in every listed state.
- Every safety notice is present and readable in every state, and the wording is byte-identical to before.
- `npm test` fails if a hard-coded colour or a warning text colour returns to the dashboard.
