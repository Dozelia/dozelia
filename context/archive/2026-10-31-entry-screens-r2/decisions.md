# Decisions — entry-screens-r2 (S-53)

Unattended run. Questions the skills would have asked were answered with the "(Recommended)" option, or, without one, by least risk / reversible / smallest scope / existing repo pattern.

## Orchestrator decisions (taken before planning)

- plan — Roadmap Unknown (confirm-email emoji, home "Informacja" label) → apply both: emoji becomes an icon, "Informacja" label dropped; all other wording and form attributes byte-identical — orchestrator decision.
- plan — Missing-config notice text → from `src/lib/config-status.ts` only, never the prototype's "Aplikacja nie jest skonfigurowana …" — orchestrator decision.
- plan — Auth API routes, middleware, `AppShell.astro`, `src/lib/navigation.ts` and tokens → unchanged — orchestrator decision.
- plan — Dev/preview port → 4371 only; local Supabase at 127.0.0.1:54321, never started/stopped/reset — orchestrator decision.

## Auto-answered planning questions

- plan — Complexity assessment / question budget → LOW, recommended budget — four public pages, presentational only, no data/API/auth change; the roadmap Unknown is already settled by the orchestrator.
- plan — "Informacja" label → no code change needed: the app's home already shows "Twoje konto zostało usunięte." without a label (`src/pages/index.astro:10`, `Banner.astro` has no title); the label exists only in the round-1 prototype (`prototype/screens2.jsx:44`). The plan records this and pins it in the before/after capture — smallest scope, the decision is already true in the app.
- plan — Brand on sign-in / sign-up / confirm-email → a new header bar with the centred "Dozelia" brand linking to `/` (prototype `chrome: 'min'`, `r2-core.jsx:22`), built as `src/components/AuthHeader.astro` around a new `src/components/Brand.astro` — one component for three pages; follows the prototype.
- plan — Brand on home → added at the left of the existing `Topbar.astro` (prototype `chrome: 'out'`, `r2-core.jsx:23`); the existing "Nie jesteś zalogowany" / "Zaloguj się" / "Załóż konto" stay — README wording table says to use Topbar's existing text as is.
- plan — Brand mark (the prototype's ringed dot `.brand i`) → not added; the brand is the text "Dozelia" styled like the brand in `AppShell.astro` (`text-primary text-xl font-bold tracking-tight`) — S-46 shipped the shell brand without the mark, so the entry screens match the real app, not the prototype; no new decorative element to review.
- plan — Signed-in user on home (Topbar shows e-mail, "Panel", "Wyloguj się") → keep that branch unchanged; it is existing text and not the S-46 shell navigation; S-46 explicitly kept home on Topbar — wording frozen, smallest scope.
- plan — Confirm-email icon → lucide `Mail` (production "Sprawdź swoją skrzynkę e-mail") and `CircleCheck` (dev auto-confirmed), `text-primary`, 44 px, `aria-hidden` — matches the prototype's `mail`/`check` icons (`r2-screens.jsx:119`), lucide is the repo's icon set, colour from tokens.
- plan — Prototype disables home CTAs when the backend is not configured → not done; behaviour change outside the slice's "content unchanged" outcome. FOLLOW-UP below.
- plan — Missing-config notice position (prototype shows it inside `<main>` under the header; app renders it in `Layout.astro` above everything) → unchanged; `Layout.astro` is shared by every page and the risk line requires the notice byte-identical.
- plan — Server error position on sign-in/sign-up (prototype: above the card; app: inside the form before the submit button) → unchanged; moving it changes the form's DOM order and the text capture; forms are already the round-1 design.
- plan — Field leading icons (app has them, prototype does not) → kept; the React forms are not touched in this slice (form attributes byte-identical).
- plan — Page-level `min-h-screen` wrappers on auth pages (S-46 FOLLOW-UP) → kept; there is no shell around these pages, so the nested-scroll issue S-46 fixed does not apply.
- plan — Guard against regressions → new repo test `src/lib/entry-screens.repo.test.ts`: home and auth pages render the brand and never the shell navigation; no pictographic emoji in any `.astro`/`.tsx` under `src/` — the brief rules out emoji as UI and the scan covers new files automatically, like the colour scan.
- plan — Wording proof → adapt the S-46 `capture.mjs` harness to the eight public states (home, home-deleted, home-signed-in, signin, signin-error, signup, signup-error, confirm-email) in dev, plus confirm-email in a production preview for the non-dev variant; diff `<main>` text (must be identical except the removed emoji line on confirm-email) and record the full-page text (only "Dozelia" brand lines added) — follows S-46.
- plan — Missing-config notice proof → `git diff` over `src/layouts/Layout.astro`, `src/components/Banner.astro` and `src/lib/config-status.ts` must be empty; rendering it needs a server without Supabase env, which would collide with the shared local setup, so the visual check goes to NEEDS HUMAN CHECK.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).
- plan-review — F1 criterion 2.5 diffed against `master` (behind HEAD, never empty) → fixed: diff against branch base `ee4107f` — only correct option.
- plan-review — F2 Topbar three-child `justify-between` layout → fixed: wrap existing content in a right-aligned `ml-auto` div (Recommended, matches prototype, no wording change).
- plan-review — F3 emoji regex also matches ©/™ → accepted as is — strict guard, nothing in src triggers it today.

## Implementation log

- implement — Exec mode for each phase → implement in this context — small presentational slice; the unattended run has no one to watch, so a subagent adds only handoff cost.
- implement — Roadmap flip → S-53 set to in-progress in the working tree but NOT staged: roadmap.md already had uncommitted edits before the run (orchestrator's), so it stays out of every commit.
- 1.1 ticked — `git status --short src/` printed nothing before the dev capture and before the preview build.
- 1.2 ticked — `capture.mjs baseline/before --html` captured all eight states (exit 0), `delete home-signed-in: ok (/?deleted=1)` is the only account created; `--only confirm-email` against `npm run preview` on 4371 saved `before-prod/` (exit 0).
- 1.3 ticked with a wording note — "Twoje konto zostało usunięte." is in `before/home-deleted.page.txt` (the Banner sits outside `<main>`, so it is absent from `.main.txt`, contrary to the plan's file name); "Informacja" appears in no captured file.
- implement — Servers → `npm run dev` / `npm run preview` daemonize on 4371 and are stopped with `astro dev stop` / `astro preview stop`; foreground `&` runs die with the shell.

- 2.1–2.5 ticked — `npm test` 430 passed (27 files incl. entry-screens, app-shell, colour and copy scans); `npm run lint` clean; `npx astro check` 0 errors, 0 warnings; `npm run build` complete; `git diff --stat ee4107f` over the protected paths is empty. Deliberate break: removing the AuthHeader import from signin.astro, and adding an emoji to Brand.astro, each turned `entry-screens.repo.test.ts` red; both restored with `git checkout --`.
- 3.1 ticked — `diff -r` of `*.main.txt` before/after: only the removed "✅" line (dev) and "📧" line (prod, before-prod/after-prod) on confirm-email.
- 3.2 ticked — `diff` of `*.page.txt`: only added "Dozelia" lines (one per state) plus the same two removed emoji lines.
- 3.3 ticked — every `after/*.html` and `after-prod/confirm-email.html` has exactly one `<header>` with `<a href="/">Dozelia`; zero "Główna nawigacja"; zero `/api/auth/signout` on anonymous states; `home-signed-in` keeps its one signout form with "Wyloguj się".
- 3.4 ticked — `<form>` and `<input>` tags of signin, signin-error, signup, signup-error are byte-identical before/after (`cmp`).
- 3.5 ticked — `after/confirm-email.html` has `lucide-circle-check`, `after-prod/confirm-email.html` has `lucide-mail`, both `aria-hidden="true"` svg with `text-primary size-11`; no pictographic character in either.
- 3.6 ticked — `BASE_URL=http://localhost:4371 npm run smoke` against the production preview: "All smoke steps passed".

## NEEDS HUMAN CHECK

- 3.7 — browser user: at 360 px and ≥ 860 px width, in light and dark OS theme, open `/auth/signin`, `/auth/signup`, `/auth/confirm-email` (centred "Dozelia" bar, no other navigation) and `/` (brand at left of the Topbar, text and buttons wrap, no horizontal scroll).
- 3.8 — browser user: on `/auth/confirm-email` the icon is primary-coloured, 44 px, above the heading like the prototype (`r2-screens.jsx:119`); Tab from the page top: the brand link is the first stop and shows the focus outline.
- 3.9 — browser user: start the app without `SUPABASE_URL`/`SUPABASE_KEY` (not done here: the local Supabase is shared) and check that "Supabase nie jest skonfigurowany — funkcje uwierzytelniania są wyłączone." shows unchanged on home and auth pages. Code evidence: `git diff ee4107f` over `src/layouts`, `src/components/Banner.astro`, `src/lib/config-status.ts` is empty.

## FOLLOW-UP

- FOLLOW-UP: the prototype disables "Zaloguj się" / "Załóż konto" on home when Supabase is not configured (`r2-screens.jsx:132`); the app keeps them active. A separate behaviour change if wanted.
- FOLLOW-UP: the prototype renders the missing-config notice inside the page content under the header; the app renders it in `Layout.astro` above all content on every page. Moving it would touch every page.

## Impl review

- impl-review — Triage of F1 (brand classes duplicate AppShell) and F2 (self-link brand) → SKIPPED — OBSERVATIONs, class not in lessons.md or another slice's review; 0 critical, 0 warnings, nothing accepted as risk.
