# Shared navigation shell and new tokens (S-46) — Plan Brief

> Full plan: `context/changes/app-shell-navigation/plan.md`

## What & Why

Users have no map of the app: signed-in pages are reached through a link row on the dashboard and "Wróć do panelu" back links. This slice gives every signed-in page one shared navigation from the round-2 design, on a phone and on desktop, and adds the tokens the shell needs. It goes first because every later redesign screen sits inside it.

## Starting Point

`Layout.astro` renders only the head and banners; each page builds its own wrapper. The dashboard ends with five page links and a sign-out button; weight, timeline, summary, profile and taper start or end with "Wróć do panelu". `--sidebar*` tokens exist; `--elevation`, `--text-caption` and the Tailwind `@source not` fix do not.

## Desired End State

Signed in, a phone shows a header (brand + "Menu") and a bottom bar with Panel, Dziennik wagi, Oś czasu, Podsumowanie dla lekarza; "Menu" opens a panel with all six pages, the e-mail and "Wyloguj się", and Escape closes it. From 860 px a left side nav shows all six pages with the current one marked. Home, auth pages and the shared doctor page show no navigation. Page content wording is unchanged, proven by a before/after text diff.

## Key Decisions Made

| Decision                  | Choice                                                               | Why (1 sentence)                                  | Source       |
| ------------------------- | -------------------------------------------------------------------- | ------------------------------------------------- | ------------ |
| New strings               | "Menu", "Główna nawigacja", native-speaker check                     | Approved for building; flagged for review         | Orchestrator |
| Nav labels                | Existing page titles only, also in the bottom bar                    | No new wording                                    | Orchestrator |
| Old navigation            | Remove dashboard link row and "Wróć do panelu" links here            | No page shows two navigations                     | Orchestrator |
| Dashboard sign-out button | Removed with the link row                                            | Shell carries "Wyloguj się"; avoids two sign-outs | Plan (auto)  |
| Tailwind scan fix         | `@source not "../../context";` in this slice                         | Same stylesheet                                   | Orchestrator |
| Shell location            | New `src/layouts/AppShell.astro` wrapping `Layout.astro`             | One place; public pages untouched                 | Plan (auto)  |
| Menu behaviour            | Small bundled script, disclosure pattern                             | No island hydration; Escape returns focus         | Plan (auto)  |
| `/summary/share`          | In the shell, marks summary as current, keeps "Wróć do podsumowania" | Signed-in page; only dashboard back links removed | Plan (auto)  |
| Chart tokens              | Not touched                                                          | Owned by S-48                                     | Roadmap      |
| Wording proof             | Adapted `capture.mjs`, `<main>` text diff                            | Pattern of S-23/S-25                              | Plan (auto)  |

## Scope

**In scope:** `AppShell.astro`, `src/lib/navigation.ts` + tests, tokens `--elevation` / `--text-caption` / 860 px breakpoint, h1 1.75rem from 860 px on signed-in pages, Tailwind scan fix, seven signed-in pages moved into the shell, back links / link row removed, dead `back` copy keys removed, repo test for shell coverage, before/after capture.

**Out of scope:** restyling any page content, home/auth/shared pages (S-51, S-53), Topbar, chart tokens (S-48), "Kopiuj link" (S-50), print paper scope (S-51), middleware/API/data.

## Architecture / Approach

Pages swap `Layout` for `AppShell`, which wraps `Layout` and renders three CSS-switched pieces from one destination list (`APP_NAV`): phone header + panel, desktop side nav, phone bottom bar. Current page comes from `Astro.url.pathname` via `isCurrentPath`. Page `<main>` stays the page's own, so the wording diff reads only page content.

## Phases at a Glance

| Phase                                  | What it delivers                                            | Key risk                                            |
| -------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| 1. Baseline capture                    | "Before" text of 14 states on untouched source              | Needs local Supabase + service-role key for cleanup |
| 2. Tokens, navigation module, AppShell | Tokens, scan fix, tested nav data, unused shell             | Colour/copy scans on new files                      |
| 3. Pages into the shell                | Shell on all signed-in pages, old links removed, diff proof | Accidental wording change; long labels at 360 px    |

**Prerequisites:** local Supabase running, dev server with `SUPABASE_SERVICE_ROLE_KEY`.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- Prototype is marked "proposed" until the user's browser review; visual fidelity, Escape/focus and print are human checks.
- The phone Menu is a native `<details>`, so it opens without JavaScript and all six destinations stay reachable; JS only adds Escape-to-close and focus return.
- Full titles in the bottom bar wrap to two lines at 360 px; must fit 64 px.

## Success Criteria (Summary)

- Every signed-in page is reachable from one navigation on phone and desktop, with the current page marked.
- Public pages show no navigation; no "Wróć do panelu" or dashboard link row remains.
- `<main>` text diff shows only the planned removals; all gates (lint, tests, astro check, build, smoke) green.
