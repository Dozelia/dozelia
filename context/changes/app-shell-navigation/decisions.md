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

## NEEDS HUMAN CHECK

(Filled in during implementation; see plan Progress manual rows.)

- Native speaker — read "Menu" (Menu button label) and "Główna nawigacja" (aria-label of the nav landmarks, heard by screen readers).

## FOLLOW-UP

(none yet)
