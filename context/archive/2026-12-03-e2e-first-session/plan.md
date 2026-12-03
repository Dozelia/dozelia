# Playwright First-Session E2E Implementation Plan

## Overview

Add Playwright browser tests for risk R4 (`context/foundation/test-plan.md` §1): a new user's first
session and the share-link copy/revoke flow must work in a real browser against a production build
and local Supabase, including the React islands and the inline scripts that the HTTP smoke never
runs. Three specs — an auth-gate seed, the first session, the share link — run locally from a
worktree and in the CI `smoke` job against the preview it already starts.

## Current State Analysis

- No browser tests exist. `@playwright/test` is not installed; only Vitest's optional peer mentions
  Playwright in `package-lock.json`.
- The CI `smoke` job (`.github/workflows/ci.yml:29-74`) starts pinned local Supabase, runs pgTAP,
  writes `.env`/`.dev.vars`, builds, starts `npm run preview -- --port 4321` with a readiness loop,
  runs `smoke` and `smoke:isolation`, then checks that 6 user tables are empty.
- `scripts/assert-local-supabase.mjs:55` exports `assertLocalSupabase({ baseUrl })`. It reads
  `SUPABASE_URL` from `process.env` and every `.dev.vars*`/`.env*` in `process.cwd()` (except
  `*.example`) and exits 2 on refusal. The preview serves the secrets `npm run build` copied into
  `dist/server/.dev.vars`, which the guard does not read.
- The client JS on the first-session path: islands `SignUpForm`, `SignInForm`, `ProfileForm`,
  `DeleteAccountForm` (all `client:load`); the nausea checkbox's inline
  `onchange="this.form.requestSubmit()"` (`src/pages/dashboard.astro:384-400`); the share copy
  script (`src/pages/summary/share.astro:126-146`). Everything else posts native forms.
- No `data-testid` in `src/`; labels are associated with inputs on every inspected form.

## Desired End State

`npm run test:e2e` from a worktree with a local `.dev.vars` builds the app, starts the preview,
and runs three specs green with zero retries, leaving no rows in the 6 user tables. A non-local
`SUPABASE_URL` in the working directory or in `dist/server/.dev.vars` aborts before any request.
In CI the same specs run after the isolation smoke against the job's preview, the empty-DB check
still passes, and a failure uploads the HTML report and traces. Each spec has been seen to fail
on a deliberate break of the behaviour it protects.

### Key Discoveries:

- The meal plan renders only with a dose **and** a weight (`src/pages/dashboard.astro:114`); a new
  account has a null weight (`supabase/migrations/20260924225536_create_profiles_table.sql:32-46`)
  and sees "Ustaw swoją wagę w profilu i zobacz cel białkowy oraz plan posiłków."
  (`dashboard.astro:284-292`).
- Sign-up always redirects to `/auth/confirm-email` (`src/pages/api/auth/signup.ts:25`); sign-in
  redirects to `/` (`src/pages/api/auth/signin.ts:25`), not `/dashboard`.
- Day-1 nausea oracle from the seed (`supabase/migrations/20260928202417_create_doses_and_meals.sql:56-74`)
  and `filterMeals` (`src/lib/services/mealplan.ts:32-45`): "Pierś z kurczaka z ryżem i warzywami"
  (40 g, not nausea-friendly) is listed before the toggle and gone after; "Koktajl proteinowy
  bananowy" (30 g, nausea-friendly) stays. The dashboard lists every filtered meal.
- `/api/account/delete` needs a signed-in session and `confirm=DELETE`, and redirects to
  `/?deleted=1` (`src/pages/api/account/delete.ts:9-53`).
- Astro 7.3.2 backgrounds `astro preview` when run by an agent unless `ASTRO_PREVIEW_BACKGROUND`
  is set (`node_modules/astro/dist/cli/preview/index.js:45-50`).
- GoTrue allows 30 sign-ups + sign-ins per 5 minutes per IP (`supabase/config.toml:190`); `smoke`
  makes 7 such requests and `smoke:isolation` at most 8. Anonymous `/shared/` is limited to 30 per
  60 s (`wrangler.jsonc:14-21`).
- `tsconfig.json:3-4` includes `**/*`, so E2E files are type-checked by `astro check` and type-aware
  ESLint (`eslint.config.js:16-23`) as soon as they exist.

## What We're NOT Doing

- No browsers other than Chromium; no mobile viewports; no visual or screenshot assertions
  (test-plan §5 excludes them).
- No E2E for cycle or protein maths beyond what the first-session oracle shows (test-plan §8).
- No persistent test user, and no exemption in the empty-DB check.
- No retries, locally or in CI.
- No `data-testid` attributes or other production-markup changes for testability.
- No Playwright step outside the `smoke` job, no new CI job, no browser cache in CI.
- No pinning of `psql`/`curl` in the smoke job (archived follow-up F4 stays separate).
- No E2E for taper, weight history, timeline, export or the no-JS / denied-clipboard copy paths.

## Implementation Approach

Follow the `/10x-e2e-setup` and `/10x-e2e` conventions (`tests/e2e/`, setup project with
`storageState`, role/label/text locators, no `waitForTimeout`, asserted cleanup, one test per risk),
with these decisions from planning:

- **Server:** locally `webServer` runs `npm run build && npm run preview -- --port 4321` with
  `ASTRO_PREVIEW_BACKGROUND=1`; in CI `reuseExistingServer` picks up the job's running preview.
- **Users:** a setup project signs up a unique per-run user over HTTP and saves `storageState`; a
  teardown project deletes it and asserts the deletion. The first-session spec signs up its own
  user through the UI and deletes it through the profile page, with an HTTP fallback in a
  `finally`-style hook so a failed run still cleans up.
- **Guard:** `globalSetup` calls the shared guard before `webServer` builds; the guard also checks
  `dist/server/.dev.vars` when present, which protects the smoke scripts too.
- **Retries:** `retries: 0`, `trace: "retain-on-failure"`, `screenshot: "only-on-failure"`,
  `workers: 1`.

## Critical Implementation Details

- **Timing & lifecycle:** `globalSetup` runs before `webServer` starts, so the guard sees the env the
  build is about to copy; it cannot see `dist/server/.dev.vars` from a build that has not happened
  yet, which is why the guard also checks that file (covers a reused, possibly stale server).
  `process.exit(2)` from the guard aborts Playwright without a report — acceptable, and the guard's
  stderr names the reason.
- **Hydration:** form submits on islands that create data (sign-up, profile save, account delete)
  must wait once for hydration (`page.waitForFunction(() => !document.querySelector("astro-island[ssr]"))`)
  instead of retrying with `toPass`, which would create a second user or save twice.
- **Budgets:** one full E2E run makes at most 6 GoTrue requests (setup sign-up + sign-in, first-session
  sign-up + sign-in, plus at most 2 for fallback re-sign-in) and exactly 2 anonymous `/shared/`
  requests, so `smoke` (7) + `smoke:isolation` (≤ 8) + E2E (≤ 6) stays within 30 per 5 minutes.

## Phase 1: Playwright foundation and auth-gate seed

### Overview

Install and configure Playwright so it cannot run against a non-local Supabase, coexists with the
lint, type-check and hook setup, and proves itself with one anonymous seed spec.

### Changes Required:

#### 1. Dependencies and script

**File**: `package.json`, `package-lock.json`

**Intent**: Add `@playwright/test` as an exact-version devDependency (no caret) and a
`test:e2e` script so CI and humans run the locked version.

**Contract**: `"test:e2e": "playwright test"`; browsers installed with
`npx --no-install playwright install chromium` (locally) — the revision comes from the locked package.

#### 2. Playwright config

**File**: `playwright.config.ts`

**Intent**: One config for local and CI: Chromium only, `testDir: "tests/e2e"`, base URL from
`BASE_URL` (default `http://localhost:4321`), zero retries, one worker, traces and screenshots kept
on failure, HTML report not auto-opened.

**Contract**:

- `globalSetup: "./tests/e2e/global-setup.ts"`.
- `webServer`: command `npm run build && npm run preview -- --port 4321`, `url` base URL,
  `reuseExistingServer: true` when `CI` is set (the job's preview), `false` otherwise so a local run
  always builds from the current tree; `env: { ASTRO_PREVIEW_BACKGROUND: "1" }`; timeout long enough
  for a cold build (≥ 180 s).
- Projects in this phase: one `chromium` project only. Phase 2 adds `setup` (matches `*.setup.ts`,
  teardown `teardown`) and `teardown` (matches `*.teardown.ts`), and makes `chromium` depend on
  `setup` with `storageState: "playwright/.auth/user.json"`.
- `retries: 0`, `workers: 1`, `fullyParallel: false`, `forbidOnly: !!process.env.CI`.

#### 3. Guard

**File**: `scripts/assert-local-supabase.mjs`, `tests/e2e/global-setup.ts`

**Intent**: Refuse to run when the build the preview serves points at a non-local Supabase, and call
the guard from Playwright before any server or request.

**Contract**: The guard additionally reads `SUPABASE_URL` from `dist/server/.dev.vars` (relative to
`process.cwd()`) when that file exists, with the same duplicate, comment and locality rules, and
names the file in its refusal message. The exported signature `assertLocalSupabase({ baseUrl })`
is unchanged, so `scripts/smoke.mjs` and `scripts/smoke-isolation.mjs` get the check without edits.
`global-setup.ts` imports it with the `.mjs` extension and calls it with the config's base URL.
Update the guard's header comment.

#### 4. Repo hygiene

**File**: `.gitignore`, `tsconfig.json`, `eslint.config.js`

**Intent**: Keep generated output and session cookies out of git, lint and type-check; keep React
lint rules off Playwright fixtures.

**Contract**:

- `.gitignore`: `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.auth/`.
- `tsconfig.json` `exclude`: add `test-results`, `playwright-report`, `blob-report`.
- `eslint.config.js`: a block for `tests/e2e/**` and `playwright.config.ts` that turns off the
  React/react-hooks rules only if they fire on Playwright's `use(...)` fixtures (verify first;
  otherwise no change). Do not loosen type-checked rules.

#### 5. Seed spec

**File**: `tests/e2e/seed.spec.ts`

**Intent**: The cheapest browser-level proof that the stack works: an anonymous visitor opening
`/dashboard` lands on the sign-in page.

**Contract**: Opts out of the stored session (`test.use({ storageState: { cookies: [], origins: [] } })`);
asserts URL `/auth/signin` and the "Logowanie" heading. The explicit empty storage state keeps it
independent of the setup project phase 2 adds.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Unit tests pass: `npm test`
- Type check passes: `npx astro check`
- Hook tests pass: `npm run test:hooks`
- Seed spec passes from a cold server (nothing on :4321) in a worktree with local `.dev.vars`: `npm run test:e2e`
- Guard refuses a hosted `SUPABASE_URL` in `dist/server/.dev.vars` with exit 2, and the existing guard cases still pass

#### Manual Verification:

- Deliberate break: remove `/dashboard` from `PROTECTED_ROUTES` in `src/middleware.ts`, rebuild, watch exactly the seed spec fail on its URL assertion, restore

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Per-run user and first-session spec

### Overview

Add the per-run setup and teardown, and the first-session spec that walks a brand-new user from
sign-up to the nausea-adjusted plan, survives a reload, and deletes the account through the UI.

### Changes Required:

#### 1. Setup and teardown

**File**: `playwright.config.ts`, `tests/e2e/auth.setup.ts`, `tests/e2e/auth.teardown.ts`, `tests/e2e/support/` (helpers)

**Intent**: Add the `setup` and `teardown` projects to `playwright.config.ts` (see Phase 1 §2) and
create one unique user per run over HTTP (form POSTs to `/api/auth/signup` and
`/api/auth/signin`, same `Origin` header as smoke), save its session to
`playwright/.auth/user.json`, and delete it at the end with an asserted redirect.

**Contract**:

- Email `e2e-<runId>@gmail.com` (gmail.com, as in `scripts/smoke.mjs:11`), fixed password.
- The user's email must reach the teardown (write it next to the storage state under
  `playwright/.auth/`).
- Teardown: `POST /api/account/delete` with `confirm=DELETE` using the stored session; assert the
  302 to `/?deleted=1`, then assert a sign-in with the same credentials is refused.

#### 2. First-session spec

**File**: `tests/e2e/first-session.spec.ts`

**Intent**: Prove R4's oracle in a browser for a user created inside the spec.

**Contract**: Uses an empty storage state and its own unique user. Steps and assertions:

1. `/auth/signup`: fill "E-mail", "Hasło" (`exact`), "Powtórz hasło", click "Załóż konto" after
   hydration → confirm-email page.
2. `/auth/signin`: sign in (button role "Zaloguj się") → `/`; go to `/dashboard`.
3. Dashboard shows "Nie masz jeszcze zapisanych dawek." and the weight prompt.
4. Follow the "profilu" link, set "Waga (kg)" (e.g. 80), "Zapisz profil" → success on `/profile`.
5. `/dashboard`: choose "Ozempic", keep today's date, "Zapisz dawkę" → "Zapisano.", cycle card
   "Dzień 1 / 7".
6. Plan shows the disclaimer heading `MEAL_PLAN_DISCLAIMER.heading`, "Dzisiejszy cel białkowy",
   the phase label "Po wstrzyknięciu", and lists both "Pierś z kurczaka z ryżem i warzywami" and
   "Koktajl proteinowy bananowy".
7. Tick "Mam dziś nudności (pokaż tylko lżejsze posiłki)" → "Zapisano nudności na dziś.", the
   checkbox is checked, the chicken meal is gone, the shake remains.
8. Reload: checkbox still checked, chicken still absent, the dose still in "Historia dawek".
9. `/profile` → "Strefa niebezpieczna": type `DELETE`, "Usuń moje konto" → `/?deleted=1`.

- Cleanup: if the spec fails before step 9, an `afterEach`/`finally` hook deletes the account over
  HTTP (re-signing in if needed) and asserts the deletion; the hook must not swallow its own error.
- Import copy constants from `src/lib` (e.g. `MEAL_PLAN_DISCLAIMER`) where the spec checks
  required wording, instead of retyping them.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests and type check pass: `npm run lint && npm test && npx astro check`
- All specs pass from a cold server: `npm run test:e2e`
- After the run the 6 user tables are empty (`docker exec supabase_db_<project> psql -U postgres -tAc "select count(*) from …"`, as in test-plan §6.9)

#### Manual Verification:

- Deliberate break 1: remove the nausea checkbox's `onchange` in `src/pages/dashboard.astro`, rebuild, watch the spec fail at step 7 (success text or checked state), restore; tables empty afterwards
- Deliberate break 2: make `ProfileForm` submit nothing (e.g. drop the weight field's `name`), rebuild, watch the spec fail at step 4 or 6 (no plan), restore; tables empty afterwards

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 3: Share-link spec

### Overview

Prove the copy button and revoke end to end: the copied link is the link a doctor opens, and after
revoke that same link answers "not found".

### Changes Required:

#### 1. Share spec

**File**: `tests/e2e/share-link.spec.ts`

**Intent**: Uses the per-run setup user. Creates a link, copies it, opens it anonymously, revokes
it, and opens it again.

**Contract**:

1. Grant `clipboard-read` and `clipboard-write` for the base-URL origin.
2. `/summary`: in "Udostępnij lekarzowi", tick the consent checkbox, "Utwórz link" → "Link dla
   lekarza jest gotowy".
3. Click "Kopiuj link" → button reads "Skopiowano" and the status region announces "Link skopiowany
   do schowka."; the clipboard text equals the value of "Link do podsumowania" and starts with the
   base URL's `/shared/`.
4. In a new context with no session, open the copied link → heading "Podsumowanie terapii
   pacjenta" (`SHARED_SUMMARY_COPY.heading`).
5. Back in the signed-in context, `/summary` → "Aktywne linki": open "Zakończ link", click the
   "Zakończ link z dnia …" button → "Link został zakończony. Przestał działać." and "Nie masz
   aktywnych linków.".
6. Anonymous context reopens the same link → "Nie znaleziono podsumowania".

- Exactly 2 anonymous `/shared/` requests per run.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests and type check pass: `npm run lint && npm test && npx astro check`
- All specs pass from a cold server: `npm run test:e2e`
- After the run the 6 user tables are empty

#### Manual Verification:

- Deliberate break 1: make the copy script skip `navigator.clipboard.writeText` (button stays hidden or label unchanged), rebuild, watch the spec fail at step 3, restore
- Deliberate break 2: make `/api/summary/shares/revoke` redirect with success without updating the row, rebuild, watch the spec fail at step 6 (summary still shown), restore

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 4: CI step

### Overview

Run the E2E suite inside the existing `smoke` job against its running preview, with the browser
installed from the locked package and the report uploaded on failure.

### Changes Required:

#### 1. Smoke job

**File**: `.github/workflows/ci.yml`

**Intent**: Add the E2E steps after "Run cross-account isolation smoke" and before "Preview server
log", so the empty-DB check also proves E2E cleanup.

**Contract**:

- "Install Playwright browser": `npx --no-install playwright install --with-deps chromium`.
- "Run E2E": `if: ${{ !cancelled() }}`, `BASE_URL=http://localhost:4321 npm run test:e2e` with
  `CI` set (GitHub sets it), so `webServer` reuses the running preview.
- "Upload E2E report": `if: failure()`, `actions/upload-artifact@v4` with `playwright-report/` and
  `test-results/`, short retention.
- The empty-DB check and `supabase stop` stay last.

### Success Criteria:

#### Automated Verification:

- Workflow YAML parses and lint passes: `npm run lint`
- CI on the branch's PR: `ci` and `smoke` jobs green, E2E step ran all specs, empty-DB check green

#### Manual Verification:

- Throwaway PR with one E2E assertion inverted: the E2E step goes red, the report artifact is uploaded, the empty-DB check still passes (cleanup ran); close the PR without merging

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 5: Documentation

### Overview

Record how to write and run E2E specs, and update the test plan's status, baseline and R4 oracle.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Replace §6.7 "TBD" with the E2E recipe; reflect the new layer and phase 5 status.

**Contract**:

- §6.7: location `tests/e2e/`, reference specs, setup/teardown user, guard and worktree rule,
  hydration wait for data-creating islands, locator rules, budgets (≤ 6 GoTrue, 2 `/shared/`),
  break-check procedure, command `npm run test:e2e`, CI reuse of the preview.
- §1 R4: oracle notes that the first-session plan appears after a weight is set; status covered.
- §3 Baseline: Browser E2E row filled; CI row mentions the E2E step.
- §4 phase 5 status: done; §5 CI `smoke` gate unchanged in wording if already accurate.

#### 2. Agent guide

**File**: `CLAUDE.md`

**Intent**: Add the `npm run test:e2e` command with its local-Supabase and worktree requirement and
the browser install command.

**Contract**: One bullet under `## Commands`, consistent with the `smoke` bullets.

### Success Criteria:

#### Automated Verification:

- Formatting passes: `npx prettier --check context/foundation/test-plan.md CLAUDE.md`

#### Manual Verification:

- §6.7 recipe followed from scratch in a fresh worktree produces a green run

---

## Testing Strategy

### Unit Tests:

- Guard: add cases for `dist/server/.dev.vars` (local passes, hosted refuses, duplicate refuses) to
  the guard checks used in the archived change (scratch script) or a colocated test if one exists.

### Integration Tests:

- The three Playwright specs are the integration layer; each is proven by a deliberate break.

### Manual Testing Steps:

1. In a worktree with local `.dev.vars`, stop any server on :4321, run `npm run test:e2e`.
2. Check the 6 user tables are empty afterwards.
3. Run the break-checks listed per phase.

## Performance Considerations

A local cold run includes `npm run build` (tens of seconds). CI adds a Chromium install with system
deps on each run (no cache, by decision) and the three specs.

## Migration Notes

Not applicable — no schema or data changes.

## References

- Research: `context/changes/e2e-first-session/research.md`
- Test plan: `context/foundation/test-plan.md` §1 R4, §4 phase 5, §5, §6.7, §7
- Prior guard and budgets: `context/archive/2026-11-03-cross-account-http-proof/plan.md:48-59`
- Skills: `.claude/skills/10x-e2e-setup/`, `.claude/skills/10x-e2e/`
- PRD: `context/foundation/prd.md:44-47` (primary success criterion), `:62-67` (US-01)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Playwright foundation and auth-gate seed

#### Automated

- [x] 1.1 Lint passes — 7cc1715
- [x] 1.2 Unit tests pass — 7cc1715
- [x] 1.3 Type check passes — 7cc1715
- [x] 1.4 Hook tests pass — 7cc1715
- [x] 1.5 Seed spec passes from a cold server — 7cc1715
- [x] 1.6 Guard refuses a hosted SUPABASE_URL in dist/server/.dev.vars; existing guard cases pass — 7cc1715

#### Manual

- [x] 1.7 Deliberate break: unprotected /dashboard turns the seed spec red — 7cc1715

### Phase 2: Per-run user and first-session spec

#### Automated

- [x] 2.1 Lint, unit tests and type check pass — 3231200
- [x] 2.2 All specs pass from a cold server — 3231200
- [x] 2.3 User tables empty after the run — 3231200

#### Manual

- [x] 2.4 Deliberate break: nausea auto-submit removed turns the spec red — 3231200
- [x] 2.5 Deliberate break: profile save broken turns the spec red — 3231200

### Phase 3: Share-link spec

#### Automated

- [x] 3.1 Lint, unit tests and type check pass — a431f86
- [x] 3.2 All specs pass from a cold server — a431f86
- [x] 3.3 User tables empty after the run — a431f86

#### Manual

- [x] 3.4 Deliberate break: copy script without clipboard write turns the spec red — a431f86
- [x] 3.5 Deliberate break: revoke that changes nothing turns the spec red — a431f86

### Phase 4: CI step

#### Automated

- [x] 4.1 Workflow parses and lint passes — ef8936d
- [x] 4.2 CI green on the PR with E2E and empty-DB check — ef8936d

#### Manual

- [x] 4.3 Throwaway PR with an inverted assertion goes red and uploads the report — 7e75b1c

### Phase 5: Documentation

#### Automated

- [x] 5.1 Formatting passes — 1c2750a

#### Manual

- [x] 5.2 §6.7 recipe followed from scratch produces a green run — 1c2750a
