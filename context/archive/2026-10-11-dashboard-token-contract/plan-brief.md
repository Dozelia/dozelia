# Dashboard Token Contract — Plan Brief

> Full plan: `context/changes/dashboard-token-contract/plan.md`
> Decisions (auto-answered, unattended run): `context/changes/dashboard-token-contract/decisions.md`

## What & Why

Roadmap slice S-21 (MS-03, MS-05). The dashboard is redrawn using only design tokens and shared shadcn components, and a scan proves that no hard-coded colours are left on it. This turns the style file into a contract that S-22 (the Claude Design import) and later agent sessions can follow.

## Starting Point

`dashboard.astro` has 33 hard-coded colour classes plus the hex `bg-cosmic` gradient, and it uses none of the tokens. `DoseLogForm.astro` and `Banner.astro` add more literals. `global.css` has only the neutral factory tokens, with no success, warning or info colours. Only `button` and `checkbox` exist as shared components.

## Desired End State

The dashboard looks close to today's (dark, single column) but every colour comes from `global.css` tokens, and it is drawn with Card, Alert, Input and Button. `npm test` fails if a literal colour comes back on the dashboard. `CLAUDE.md` tells later sessions to follow the same rule. The rendered text is identical to a captured baseline.

## Key Decisions Made

| Decision              | Choice                                                                                                        | Why (1 sentence)                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Scan scope            | `dashboard.astro` plus what it renders: Layout, Banner, DoseLogForm, and the used `ui/*` files                | "No hard-coded colours on that screen" includes the components the screen renders. |
| Keeping the dark look | `dark` class on the dashboard wrapper                                                                         | Reuses the existing `.dark` tokens, so no other page changes.                      |
| Functional colours    | Add `destructive-foreground`, `success`, `warning`, `info` (+ `-foreground`), light and dark, as placeholders | The roadmap marks the values as placeholders until S-22.                           |
| Shared components     | shadcn `card`, `alert` (+ warning/success/info variants), `input`; keep native radios and checkbox            | Radix radio and checkbox need hydration and would change how the forms behave.     |
| Scan form             | `color-scan.ts` + unit tests + dashboard-scoped repo test in `npm test`                                       | Mirrors the existing `copy-scan` pattern, already in CI; S-26 widens it.           |
| Agent rule            | 2–3 sentences in `CLAUDE.md`, outside the `10x-cli` markers                                                   | MS-05; the marker block is overwritten by the course tool.                         |
| Meaning preserved     | Text baseline captured via curl before edits, diffed after                                                    | The Risk says what is shown and what it means must not change.                     |

## Scope

**In scope:** new tokens in `global.css`; shadcn card, alert and input; the `button.tsx` destructive text token; rewiring `dashboard.astro`, `DoseLogForm.astro`, `Banner.astro` and `Layout.astro`; `color-scan.ts` with its tests; the CLAUDE.md UI rule.

**Out of scope:** the redesign itself; other pages, `Topbar` and `Welcome`; deleting `bg-cosmic`; a repo-wide or build-failing scan (S-26); any change to wording or to the service constants; visual-regression tooling.

## Architecture / Approach

Contract first (tokens, then registry components), then a scan that is trusted through unit tests, then the rewiring with a before/after text diff and the scoped gate turned on. Shadcn React components are rendered statically from Astro (no `client:`), so no JS is added and the forms still post natively.

## Phases at a Glance

| Phase                                   | What it delivers                                              | Key risk                                              |
| --------------------------------------- | ------------------------------------------------------------- | ----------------------------------------------------- |
| 1. Token contract and shared components | 7 new tokens, card/alert/input, button token fix              | The shadcn CLI needs network access to the registry   |
| 2. Hard-coded colour scan               | `findHardCodedColors` with pinned positive and negative cases | False positives (`href="#add"`, token look-alikes)    |
| 3. Rewire dashboard + gate + rule       | Token-only dashboard, scoped repo test, CLAUDE.md rule        | Silent change to notice semantics (`role`) or wording |

**Prerequisites:** local Supabase (Docker) for the baseline and the diff; network access for `npx shadcn@latest add`.
**Estimated effort:** ~1–2 sessions across 3 phases.

## Open Risks & Assumptions

- The placeholder colour values are a judgement call. They are replaced in S-22, so no time is spent tuning them.
- Static React components in Astro wrap their children in `astro-static-slot` (`display: contents`). Spacing must use `gap-*`.
- The browser-only checks (the look, the nausea toggle, the home-page banner) go to NEEDS HUMAN CHECK in an unattended run.

## Success Criteria (Summary)

- The dashboard shows exactly the same text in every captured state, drawn only from tokens and shared components.
- `npm test` fails if a hard-coded colour is added to the dashboard or anything it renders.
- Later agent sessions find the UI rule in `CLAUDE.md`.
