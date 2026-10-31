# Decisions — app-shell-navigation (S-46)

Unattended run. Questions the skills would have asked were answered with the "(Recommended)" option, or, without one, by least risk / reversible / smallest scope / existing repo pattern.

## Orchestrator decisions (taken before planning)

- plan — "Menu" and "Główna nawigacja" → build with them, list under NEEDS HUMAN CHECK for a native-speaker read — orchestrator decision.
- plan — Nav labels → existing page titles only (Panel, Dziennik wagi, Oś czasu, Podsumowanie dla lekarza, Profil, Plan zakończenia terapii), also in the phone bottom bar (no "Waga"/"Podsumowanie" short forms) — orchestrator decision; the prototype's `R2_NAV` uses the full titles too.
- plan — Back links and dashboard link row → removed in this slice — orchestrator decision.
- plan — Tailwind scan fix `@source not "../../context";` → included in `src/styles/global.css` — orchestrator decision.
- plan — No navigation on `/shared/[token]`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` (and home keeps its existing Topbar) → orchestrator decision.

## Auto-answered planning questions

- plan — Complexity assessment / question budget → MEDIUM, recommended budget — every page is touched but the change is presentational; no data, API or auth change.
- plan — Where does the shell live? → a new `src/layouts/AppShell.astro` that wraps `Layout.astro`, used by the seven signed-in pages — one place for the shell, follows the repo's Astro-for-layout convention; `Layout.astro` stays untouched for the no-nav pages.
- plan — Menu panel interactivity → a small bundled `<script>` inside `AppShell.astro` (disclosure pattern: `aria-expanded`, `hidden`, Escape closes and returns focus to the Menu button), not a React island — smallest JS, no hydration of the whole shell; matches the prototype's behaviour.
- plan — Dashboard "Wyloguj się" button at the foot of the link row → removed together with the link row — it is part of the same navigation block, the shell now carries "Wyloguj się", and keeping it would show two sign-out controls on desktop. The string stays visible on the page (in the shell), so no wording disappears.
- plan — Unused `back` keys in `TIMELINE_COPY` / `SUMMARY_COPY` after the back links go → delete the keys and their test pin — dead copy otherwise; `SHARE_COPY.back` ("Wróć do podsumowania") stays because that link is not a "Wróć do panelu" back link.
- plan — `/summary/share` (created-link page) → gets the shell (it is a signed-in, protected page); its "Wróć do podsumowania" button stays — the outcome is "every signed-in page", and the orchestrator only removed "Wróć do panelu" links.
- plan — Current-page marking for `/summary/share` → marks "Podsumowanie dla lekarza" (prefix match `href + "/"`) — it is a sub-page of the summary.
- plan — h1 1.75rem from 860 px → applied by the shell to the page h1 of signed-in pages only; shared/auth/home h1 untouched (restyled in S-53/S-51) — smallest scope.
- plan — `--chart-line` / `--chart-grid` / `--chart-axis` → not touched here — the roadmap gives chart tokens to S-48.
- plan — Wording proof → adapt the S-23/S-25 `capture.mjs` harness; diff the `<main>` text (wording-frozen proof) and record the full-page text separately (shell strings) — follows the earlier redesign slices.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## Plan review (auto-answered)

- plan-review — Lead's note: phone Menu without JS → F1 fixed: native `<details>/<summary>`, JS only adds Escape + focus return — repo gives no concrete reason against; keeps all six destinations reachable without JS. Brief risk line updated; new automated rows 3.8 (HTML check).
- plan-review — F2 nested `min-h-screen` on page wrappers → remove that one class in Phase 3 (Fix in plan) — avoids always-scrolling phone pages; no wording change. Rows 3.9 and manual 3.12.
- plan-review — Triage mode → "Triage findings", every finding "Fix in plan" — only findings were fixable and safe.
- plan-review — Duplicate "Główna nawigacja" landmark labels on phone (panel vs bottom bar) → ACCEPTED, not changed — the wording rule allows no new strings; revisit in the native-speaker check.

## Implementation (auto-answered)

- implement P1 — Exec mode for phase 1 → implement in this context — the harness is one adapted file and the gates and capture run here anyway; no context pressure.
- implement P1 — Baseline capture → 14 states captured 2026-10-31 (Europe/Warsaw) from unmodified `src/` (`git status --short src/` empty) on dev server port 4399 with local Supabase (127.0.0.1:54321, keys in gitignored `.dev.vars`); all 13 synthetic accounts deleted (each `/?deleted=1`). `shared` is fetched inside the `summary-share-created` run, before that account is deleted (deletion cascades the link).
- implement P1 — `.dev.vars` created from `supabase status -o env` (local keys only) so the dev server and the capture can run in this worktree; it is gitignored.
- implement P1 — `roadmap.md` already had uncommitted edits (milestone open); flipped S-46 to `in-progress` in the working tree, NOT staged in any commit.

- implement P2 — Exec mode → in this context — same reason as phase 1; the shell is one file I need to see rendered anyway.
- implement P2 — `class={…}` vs `class:list={…}` in `AppShell.astro` → `class:list={<cn() string>}` — `astro/prefer-class-list-directive` warns on dynamic `class`; the value is still a single `cn()` string (Topbar's pattern), never an array, so the lesson holds.
- implement P2 — Removed `select-none` from the Menu summary — the English copy scan reads it as the word "select"; it was cosmetic only. Not weakening the scan.
- implement P2 — Added `print:block!` on the shell root — otherwise the 248 px grid column stays empty when printing at a wide paper width; part of the plan's "print: no navigation".

- implement P3 — Exec mode → in this context — mechanical edits across 7 pages, checked by diff.
- implement P3 — Evidence for 3.5: `<main>` text diff before/after (baseline/before vs baseline/after, same harness, 2026-10-31): only the removed "Wróć do panelu" line (weight, timeline, summary, profile, taper, taper-selected) and, on both dashboard states, the five link-row lines plus "Wyloguj się". The only other differences are the share expiry minute ("14:30" vs "14:36", clock at capture time) in `shared` and `summary-share-created` — not a wording change.
- implement P3 — Evidence for 3.6: `home`, `signin`, `signup`, `confirm-email` page text identical; `shared` identical except that expiry minute; none contains "Główna nawigacja" (grep count 0 in the saved HTML).
- implement P3 — Evidence for 3.7: every signed-in state has exactly 3 `aria-label="Główna nawigacja"` navs. `aria-current="page"` appears once per nav that contains the destination: dashboard, weight, timeline, summary and summary-share-created have 3 (menu, side nav, bottom bar; share page marks `/summary`); profile, taper and taper-selected have 2 because `/profile` and `/taper` are not bottom-bar tabs (plan: tabs are the first four destinations), so that nav correctly has no current link. Plan row wording ("one per nav") is read as "one per nav that lists the destination".
- implement P3 — Evidence for 3.8: in all nine signed-in HTML captures the `<details>` holds all six hrefs and neither the `<details>` tag nor its content carries a `hidden` attribute.
- implement P3 — Evidence for 3.9: `grep -rn min-h-screen` over the seven signed-in pages finds nothing (auth and `/shared/[token]` keep theirs, out of scope).
- implement P3 — Evidence for 3.10: `npm run smoke` against the dev server (port 4399, local Supabase): "All smoke steps passed", incl. sign-out and account deletion.
- implement P3 — `dashboard.astro` link row removal also made imports `Button`, `SUMMARY_COPY`, `TIMELINE_COPY`, `WEIGHT_LOG_COPY` unused → removed (lint). `FOCUS` constants unused after the back links went → removed from weight, timeline, profile (kept where still used).

## NEEDS HUMAN CHECK

Browser-only rows (plan 3.11–3.15), untouched in Progress. Start: `npm run dev`, sign up on local Supabase, open each page.

- 3.11 (browser user) — at 360 px width: header shows "Dozelia" + "Menu"; the bottom bar shows four labels "Panel / Dziennik wagi / Oś czasu / Podsumowanie dla lekarza", the long ones wrapping to two lines without horizontal overflow; the current tab has a top bar, primary colour and bold text; scroll to the end of a long page (dashboard) and confirm the last content is not hidden behind the bar.
- 3.12 (browser user) — tap "Menu": panel with six links, the e-mail and "Wyloguj się"; the icon turns into X. Repeat with JavaScript disabled (it must still open and close). With JS on: press Escape in the open panel and confirm it closes and focus is on "Menu". Tab order: brand → Menu → panel links → page content → bottom bar. On a short page (e.g. empty weight log) confirm no vertical scrollbar appears beyond the viewport.
- 3.13 (browser user) — at 860 px and wider: only the left side nav (248 px) is visible, no header or bottom bar; current page has the accent background and a 3 px primary bar on its left edge; the page h1 is 1.75rem (28 px); check in light and dark (OS setting).
- 3.14 (browser user) — `/summary` print preview: no header, side nav or bottom bar and no empty left column.
- 3.15 (native speaker) — read "Menu" (button label) and "Główna nawigacja" (aria-label of the three nav landmarks; the phone shows the panel nav and the bottom bar with the same label — accepted in plan review).

(Filled in during implementation; see plan Progress manual rows.)

## FOLLOW-UP

- FOLLOW-UP: `src/pages/auth/*.astro` and `src/pages/shared/[token].astro` keep a page-level `min-h-screen` wrapper; S-51/S-53 decide on them.
- FOLLOW-UP: the `weight`/`timeline`/`summary`/`profile`/`taper` pages still wrap content in their own `div.bg-background` with the page font; S-48/S-52 can move that into the shell when they restyle.
- FOLLOW-UP: `astro check` reports 15 hints in `context/design/redesign-round-2/` prototype files (pre-existing, not from this slice).

## Impl review (auto-answered)

- impl-review — Verdict APPROVED, 0 critical, 0 warnings, 2 observations; gates re-run green (test 400, lint, astro check, build).
- impl-review — F1 (Menu panel not closed on outside click) → SKIPPED — observation, no matching class in lessons.md or other slice reviews.
- impl-review — F2 (duplicate "Główna nawigacja" label on phone) → ACCEPTED as risk — depends on the native-speaker wording check (3.15), an external decision.
