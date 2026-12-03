---
date: 2026-12-03T23:35:03+0100
researcher: lukaszgolojuch (with Claude Code)
git_commit: eeef7ac
branch: test/e2e-first-session
repository: Dozelia/dozelia
topic: "Test-plan phase 5 (e2e-first-session): what a Playwright first-session E2E must depend on, and how it fits the repo and CI"
tags: [research, e2e, playwright, ci, smoke, first-session, R4]
status: complete
last_updated: 2026-12-03
last_updated_by: lukaszgolojuch (with Claude Code)
---

# Research: Playwright first-session E2E (test-plan phase 5)

**Date**: 2026-12-03T23:35:03+0100
**Researcher**: lukaszgolojuch (with Claude Code)
**Git Commit**: eeef7ac (origin/master)
**Branch**: test/e2e-first-session
**Repository**: Dozelia/dozelia

## Research Question

Test-plan phase 5 (`context/foundation/test-plan.md` §4 row 5, risk R4) asks for Playwright with a
`webServer` that builds and previews the app, a setup project that signs in once and saves
`storageState`, a guard that aborts unless `SUPABASE_URL` is local, a seed spec for the auth gate,
a first-session spec (sign-up, first dose, plan, nausea toggle, reload), a share-link copy and
revoke spec, and a CI step inside the `smoke` job that reuses its local Supabase. What does the UI
actually offer those specs, what does the repo and CI impose on them, and which earlier decisions
apply?

## Summary

- **The first-session path needs a weight step.** The meal plan renders only when the user has a
  dose **and** a weight (`src/pages/dashboard.astro:114`, `showPlan`). A fresh account has a
  `profiles` row with a null weight (`supabase/migrations/20260924225536_create_profiles_table.sql:32-46`),
  so the dashboard shows the "Ustaw swoją wagę w profilu…" prompt (`dashboard.astro:284-292`)
  instead of the plan. The spec must save a weight on `/profile` (`ProfileForm` island) before or
  after the first dose. The PRD's success criterion (`context/foundation/prd.md:44-47`) does not
  mention this step; US-01 (`prd.md:62-67`) starts from "a signed-in user with no doses".
- **Only 4 hydrated islands are on this path or near it** (all `client:load`): `SignUpForm`,
  `SignInForm`, `ProfileForm`, `DeleteAccountForm`. The dose form, nausea toggle, share create,
  copy and revoke are server-rendered with native forms and inline scripts. The browser-only
  behaviour the smoke test cannot see is therefore: island hydration and client validation on
  sign-up/sign-in/profile, the nausea checkbox's inline `onchange="this.form.requestSubmit()"`, and
  the share copy button's clipboard script.
- **There are no `data-testid` attributes in `src/`.** Labels are associated with inputs on every
  form inspected, so role and label locators work, with two ambiguities to handle (below).
- **CI already runs a production preview on port 4321** before both smoke steps
  (`.github/workflows/ci.yml:51-55`). Phase 5's "webServer runs build and preview" collides with it
  on that port; archived decision D8 says the Playwright step reuses the running preview. The plan
  must pick one owner of the server in CI.
- **The empty-DB check after the smoke steps (`ci.yml:65-72`) forbids a persistent test user.** The
  e2e skills' default (`E2E_USERNAME` user created once) would turn that step red; E2E accounts
  must be created and deleted inside each run.
- **The local-Supabase guard checks the wrong file for a preview.** `scripts/assert-local-supabase.mjs`
  reads `SUPABASE_URL` from `process.env` and `.dev.vars*`/`.env*` in the working directory, but the
  preview serves the secrets that `npm run build` copied into `dist/server/.dev.vars`. A stale build
  against a hosted project would pass the guard.
- **Playwright is not installed**, and `.gitignore` lacks `test-results/`, `playwright-report/`,
  `blob-report/` and `playwright/.auth/` (the last holds session cookies).

## Detailed Findings

### First-session flow in the browser

**Sign-up** — `src/pages/auth/signup.astro:15-17` (h1 "Rejestracja", `SignUpForm client:load`).

- Native `<form method="POST" action="/api/auth/signup" noValidate>`
  (`src/components/auth/SignUpForm.tsx:80`). Fields: "E-mail" `#email`, "Hasło" `#password`,
  "Powtórz hasło" `#confirmPassword` (`:81-147`); submit "Załóż konto", busy "Tworzenie konta..."
  (`:151-153`).
- `src/pages/api/auth/signup.ts:14-25`: `supabase.auth.signUp`, then always redirects to
  `/auth/confirm-email` on success, `/auth/signup?error=<code>` on error.
- Email confirmation is off locally (`supabase/config.toml:209`, `enable_confirmations = false`).
- `confirm-email.astro:9-23` switches text on `import.meta.env.DEV`: in a production build/preview
  it reads "Sprawdź swoją skrzynkę e-mail" with a link "Wróć do logowania" to `/auth/signin`.
- Whether the browser is already signed in after sign-up is **not verified**. `scripts/smoke.mjs:118-150`
  signs up, then signs in explicitly before reaching `/dashboard`; the spec can follow the same
  path, which is also what a real user sees in the preview build.

**Sign-in** — `src/pages/auth/signin.astro:15-17` (h1 "Logowanie", `SignInForm client:load`).

- Fields "E-mail" `#email`, "Hasło" `#password`; submit "Zaloguj się", busy "Logowanie..."
  (`SignInForm.tsx:58-103`).
- Success redirects to `/`, not `/dashboard` (`src/pages/api/auth/signin.ts:25`). Specs must
  `goto('/dashboard')` or click "Panel" in the topbar (`src/components/Topbar.astro:24-30`).
- The public Topbar has a "Zaloguj się" **link** (`Topbar.astro:43`); scope to the button role.

**Auth gate** — `src/middleware.ts:6` protects `/dashboard`, `/profile`, `/taper`, `/weight`,
`/summary`, `/timeline` by `startsWith`; anonymous requests get 302 to `/auth/signin` with no
`next` parameter (`:33-37`). Public share paths skip the check (`:10-13`).

**Profile weight** — `src/pages/profile.astro:57-65` (`ProfileForm client:load`): label
"Waga (kg)", submit "Zapisz profil" (`src/components/profile/ProfileForm.tsx:118`, `:199`),
redirect `/profile?success=1` (`src/pages/api/profile.ts:66`). A `/weight` entry also feeds the
dashboard weight (`dashboard.astro:83`). If the user ticks the "different protein" option, the
plan's meal list and the nausea toggle are hidden (`dashboard.astro:376-384`); the spec must leave
it unticked.

**First dose** — `src/components/DoseLogForm.astro` (no island), native POST to `/api/doses`
(`:19-23`).

- Drug radios in fieldset "Lek" (`:25-43`), options "Ozempic", "Mounjaro", "Wegovy"
  (`src/lib/drugs.ts:5-9`); each radio is wrapped in its `<label>`.
- Date: label "Data dawki" `for="dose_date"`, `type=date`, defaults to today in Warsaw, `max` today
  (`:44-57`). There is no dose-amount field.
- Submit "Zapisz dawkę" with no doses, "Zapisz kolejną dawkę" after (`dashboard.astro:177-181`).
- Success: `/dashboard?success=1` (`src/pages/api/doses.ts:42`) shows "Zapisano."; that alert has
  no ARIA role (`dashboard.astro:162-166`), so match by text.
- Before the first dose: "Nie masz jeszcze zapisanych dawek." (`src/lib/errors.ts:70-72`).

**Meal plan** — Card `[data-plan]` with no heading (`dashboard.astro:295`).

- Disclaimer `Alert role="note"` from `MEAL_PLAN_DISCLAIMER`: "Tylko informacyjnie — to nie jest
  porada medyczna." (`dashboard.astro:302-308`, `src/lib/services/mealplan.ts:16-19`).
- "Dzisiejszy cel białkowy" with "<N>g" (`:312-314`); phase label for day 1
  "Po wstrzyknięciu · dni 1–2" (`mealplan.ts:10`); "Posiłki na dziś" and `<li>` "<name> — <g> g
  białka" (`:350`).
- Day 1–2 filter keeps meals with protein ≥ 20 g (`mealplan.ts:26`).

**Nausea toggle** — `dashboard.astro:384-400`: `<form method="POST" action="/api/nausea"
data-nausea-form>` with a label-wrapped checkbox `nausea`, label "Mam dziś nudności (pokaż tylko
lżejsze posiłki)", auto-submitted by inline `onchange="this.form.requestSubmit()"`; no submit
button. `aria-busy` goes on `[data-plan]` while submitting (`:429-433`).

- `src/pages/api/nausea.ts:30-42`: checked upserts today's `nausea_days` row and redirects
  `?success=nausea_saved` ("Zapisano nudności na dziś."); unchecked deletes it,
  `?success=nausea_cleared`.
- There is no "light variant" label. The observable proof is the meal list:
  `filterMeals` keeps only `nausea_friendly` meals (`mealplan.ts:40`). With no exclusions on day 1,
  seeded meals (`supabase/migrations/20260928202417_create_doses_and_meals.sql:46-80`) give an
  oracle: "Pierś z kurczaka z ryżem i warzywami" (40 g, not nausea-friendly) is listed before the
  toggle and gone after; "Koktajl proteinowy bananowy" (30 g, nausea-friendly) stays. Only the first
  five seeded meals were read; the plan should confirm against the full seed.

**Share link** — no island; plain forms plus inline scripts.

- Create (`src/pages/summary.astro:130-168`): h2 "Udostępnij lekarzowi", radios `lifetime_days`
  ("1 dzień" / "7 dni" / "14 dni", default 7 per `src/lib/services/summary-share.ts:12`), required
  checkbox `consent` ("Zgadzam się na udostępnienie mojego podsumowania…"), button "Utwórz link".
- The POST to `/summary/share` renders `src/pages/summary/share.astro` directly: h1 "Link dla
  lekarza jest gotowy" (`:72`), read-only `#share-link` labelled "Link do podsumowania" (`:75-78`).
- Copy button `#share-copy` "Kopiuj link" is `hidden` until the script sees
  `window.isSecureContext` and `navigator.clipboard.writeText` (`:126-127`); after a click it reads
  "Skopiowano" and the `role="status"` region gets "Link skopiowany do schowka." (`:139-146`); on
  failure it selects the input (`:135-137`). Playwright needs clipboard permissions on a localhost
  origin for the button to appear and the write to succeed.
- Revoke (`summary.astro:172-225`): h2 "Aktywne linki"; a `<details>` whose summary reads
  "Zakończ link" (aria-label "Zakończ link: <createdAt>"), then a submit "Zakończ link z dnia
  <createdAt>" to `/api/summary/shares/revoke`; success `/summary?success=share_revoked`, "Link
  został zakończony. Przestał działać." (`src/pages/api/summary/shares/revoke.ts:47`), and the list
  shows "Nie masz aktywnych linków." when empty.
- The anonymous page `src/pages/shared/[token].astro` was not read; its invalid-link copy
  ("Nie znaleziono podsumowania") is in `SHARED_SUMMARY_COPY` (`src/lib/errors.ts`).

**Locator notes**

- No `data-testid` in `src/` (grep). Usable hooks: `data-plan`, `data-cycle`, `data-dose-row`,
  `data-nausea-form`, `#share-*` ids.
- `getByLabel('Hasło')` also matches "Powtórz hasło" and the toggle "Pokaż hasło"
  (`src/components/auth/PasswordToggle.tsx:19`) — use `{ exact: true }`.
- "Wyloguj się" renders more than once in `src/layouts/AppShell.astro` (desktop and mobile).
- Auth inputs go `readOnly` + `aria-disabled` while submitting, not `disabled`.

### Server, env and guard

- `npm run preview` is `astro preview` (`package.json:8`) through the Cloudflare adapter, which
  needs a prior build and serves on port 4321 by default (no `server` block in `astro.config.mjs`).
- Secrets come from `dist/server/.dev.vars`, written by `npm run build` from `.dev.vars`/`.env`
  (`@cloudflare/vite-plugin`, confirmed by the file existing in `dist/server/`; precedence rules were
  inferred, not traced). Changing env needs a rebuild.
- Astro 7.3.2 backgrounds `astro preview` when it detects an agent unless
  `ASTRO_PREVIEW_BACKGROUND` is set (`node_modules/astro/dist/cli/preview/index.js:45-50`), and
  writes a lock file that blocks a second preview without `--force`/`--ignore-lock` (`:60-70`,
  `:130-140`). A Playwright `webServer` run by the agent must set that variable.
- `scripts/assert-local-supabase.mjs:55` exports `assertLocalSupabase({ baseUrl })`. It checks
  `process.env.SUPABASE_URL` and every `.dev.vars*`/`.env*` in `process.cwd()` except `*.example`,
  refuses duplicates and non-local hosts, and on refusal calls `process.exit(2)` (`:46-53`) rather
  than throwing. It does not read `dist/server/.dev.vars`. Its header already names Playwright as a
  future caller (`:1`).
- Locally, the main checkout's `.dev.vars` is not local (auto-memory `main-dev-vars-not-local.md`);
  E2E, like smoke, must run from a worktree whose `.dev.vars` came from `npx supabase status -o env`
  (`test-plan.md` §6.4).

### CI `smoke` job

- Order (`.github/workflows/ci.yml:29-74`): pinned Supabase CLI via `npx --no-install` (`:37-43`),
  `test:db`, write `.env` + `.dev.vars` from `supabase status` (`:45-49`), build, preview on 4321 with a
  60 s readiness loop (`:51-55`), `smoke`, `smoke:isolation` (`if: !cancelled()`, `:58-61`), preview
  log on failure, empty-DB check over 6 tables (`:65-72`, no `if:`), `supabase stop` (`if: always()`).
- Node is `node-version: 22` in CI (`:35`) vs `.nvmrc` `22.14.0`. No job uploads artifacts.
- Archived D8 and test-plan §5 put Playwright after the smoke steps and before the empty-DB check,
  reusing the preview.
- Lesson "Make CI steps install or pin every tool they call" (`context/foundation/lessons.md`):
  `@playwright/test` must be an exact devDependency and browsers installed in the job from the locked
  package (`npx --no-install playwright install --with-deps chromium`).

### Rate budgets in one CI run

- GoTrue: `sign_in_sign_ups = 30` per 5 minutes per IP (`supabase/config.toml:190`).
- `scripts/smoke.mjs` makes 7 requests to `/api/auth/signin|signup` (grep count on this commit);
  `smoke:isolation` caps itself at 8 (`scripts/smoke-isolation.mjs:18-23`). That leaves at least 15
  in the window if all three run within 5 minutes.
- Anonymous `/shared/` is limited to 30 per 60 s (`wrangler.jsonc:14-21`); smoke uses 5 and
  isolation up to 10.
- Playwright retries (the skill template sets `retries: 2` in CI) re-spend these budgets.

### Tooling collisions

- `vitest.config.ts:10` includes only `src/**/*.test.ts`; `vitest.hooks.config.ts:8` only
  `scripts/agent-hooks.test.ts`. A top-level `e2e/` or `tests/e2e/` with `*.spec.ts` is not picked up.
- `tsconfig.json:3-4` includes `**/*` and excludes `dist`, `.stryker-tmp`, `reports`: E2E files and
  `playwright.config.ts` are type-checked by `astro check` and type-aware ESLint
  (`eslint.config.js:16-23`, `projectService: true`), so `@playwright/test` must be installed before
  the first `.ts` file lands, or the Stop hook (`.claude/hooks/end-of-turn.sh`) fails.
- ESLint applies React and react-hooks rules to `**/*.{js,jsx,ts,tsx}` (`eslint.config.js:42-58`);
  Playwright fixtures call `use(...)`, which may trip `react-hooks/rules-of-hooks` (not verified).
- `.gitignore` has no Playwright entries; generated reports would be linted (it feeds
  `includeIgnoreFile`, `eslint.config.js:80`) and picked up by the Stop hook's untracked-file scan.

## Code References

- `src/pages/dashboard.astro:114` — `showPlan` needs dose and weight
- `src/pages/dashboard.astro:284-308` — weight prompt; plan card and disclaimer
- `src/pages/dashboard.astro:384-433` — nausea form, inline submit, busy state
- `src/components/DoseLogForm.astro:19-57` — dose form
- `src/components/auth/SignUpForm.tsx:80-153`, `SignInForm.tsx:58-103` — auth islands
- `src/pages/api/auth/signup.ts:25`, `signin.ts:25` — redirect targets
- `src/lib/services/mealplan.ts:10-40` — phase label, disclaimer, filters
- `src/pages/summary.astro:130-225`, `src/pages/summary/share.astro:72-146` — share create, copy, revoke
- `scripts/assert-local-supabase.mjs:46-74` — guard
- `.github/workflows/ci.yml:29-74` — smoke job
- `supabase/config.toml:190,209` — auth rate limit, confirmations off
- `node_modules/astro/dist/cli/preview/index.js:45-50` — agent backgrounding

## Architecture Insights

- The app keeps client JS minimal on purpose (dashboard radios and checkbox post natively;
  shadcn Radix inputs rejected because they need hydration —
  `context/archive/2026-10-11-dashboard-token-contract/decisions.md:11`). Most first-session
  behaviour is already reachable by HTTP smoke; E2E adds value at the four islands, the inline
  nausea submit, the clipboard script and the reload persistence.
- Every server-side test tool in the repo is zero-dependency (`scripts/*.mjs`). Playwright would be
  the first test dependency that downloads browsers.

## Historical Context (from prior changes)

- `context/archive/2026-11-03-cross-account-http-proof/plan.md:48,54,59` — D2 shared guard "(and
  later Playwright)"; D8 Playwright slots before the empty-DB check and reuses the preview; rate
  budgets are shared with Playwright.
- `context/archive/2026-11-03-cross-account-http-proof/plan.md:52-53` and `decisions.md:59-60` —
  target/witness rows, cleanup in `finally` with asserted deletions, stop after a failed seed, fix
  the Warsaw date once per run.
- `context/archive/2026-11-01-share-link-copy/decisions.md:18,64-67` — copy behaviour proven by
  source scan because there were no browser tests; NEEDS HUMAN CHECK rows 2.8–2.11 (copied label,
  no-JS, denied clipboard, no network) are candidates for E2E.
- NEEDS HUMAN CHECK rows an E2E could replace: nausea toggle persistence
  (`context/archive/2026-10-12-nausea-day-log/decisions.md:20`;
  `2026-10-31-dashboard-hierarchy/decisions.md:41`), share revoke
  (`2026-10-31-summary-share-revoke/decisions.md:27`), delete-account button state
  (`2026-10-31-profile-taper-r2/decisions.md:29`).
- `.claude/skills/10x-e2e-setup` prescribes `tests/e2e/`, `auth.setup.ts`, `seed.spec.ts`,
  `playwright/.auth/user.json`, a `test-stack.md` E2E section, `ASTRO_PREVIEW_BACKGROUND` on the
  webServer, and it does not touch CI. `.claude/skills/10x-e2e` rules: role/label/text locators
  only, no `waitForTimeout`, independent tests, unique data per run with asserted cleanup,
  storageState instead of UI login per test, one test per risk, and a deliberate break must go red
  on the risk's own assertion.

## Related Research

- `context/archive/2026-11-03-cross-account-http-proof/research.md` — guard and budget reasoning.

## Open Questions

1. **Who owns the server in CI?** Reuse the job's preview on 4321 (D8; `reuseExistingServer: true`)
   or let Playwright's `webServer` build and start it (test-plan phase 5 wording) and drop the
   existing step. Locally, the `webServer` route is the one the e2e skill expects.
2. **Test user lifecycle.** A setup project that signs up a fresh user per run and a teardown that
   deletes it (via `/profile` "Strefa niebezpieczna" or `/api/account/delete`), versus a persistent
   user that breaks the empty-DB check. The first-session spec signs up its own user anyway; does
   it need the shared storageState at all, or only the share spec does?
3. **Guard coverage of the build.** Run the guard in `globalSetup` before `webServer` builds (it
   then sees the env the build will copy), extend it to also check `dist/server/.dev.vars`, or both.
   Its `process.exit(2)` aborts Playwright without a report.
4. **Retries.** `retries: 0` keeps flakiness visible and protects the rate budgets; the skill
   template uses 2 in CI.
5. **Weight step placement.** Is "set weight on profile" part of the first-session oracle, or a
   precondition? The PRD criterion skips it, so the spec would encode a product fact the PRD does
   not state.
6. **Scope of the share spec.** Copy (clipboard permissions, `isSecureContext`) and revoke only, or
   also the anonymous `/shared/<token>` page after revoke (costs `/shared/` budget)?
7. Unverified: whether sign-up leaves the browser signed in; whether `react-hooks` lint fires on
   Playwright fixtures; whether `vitest related` exits 0 for an E2E file.
