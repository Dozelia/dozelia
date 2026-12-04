# E2E Browser Gaps Implementation Plan

## Overview

Close the remaining browser-only gaps for R4 with six Playwright scenarios — auth client validation,
the delete-account guard, the copy-link fallbacks (denied clipboard, JavaScript off), dose edit and
delete, and weight → protein target — add a per-run cap on Supabase Auth requests, and finish
test-plan phase 6 (cookbook, "How we test", statuses).

## Current State Analysis

- `e2e-first-session` (archived `context/archive/2026-12-03-e2e-first-session/`) shipped Playwright
  1.65.1 with `playwright.config.ts` (Chromium, `retries: 0`, `workers: 1`, projects
  `setup` → `chromium` → `teardown`), the local-Supabase guard at config load and in
  `tests/e2e/global-setup.ts`, helpers in `tests/e2e/support/` (`account.ts`, `hydration.ts`,
  `run-user.ts`) and three specs: `seed`, `first-session`, `share-link`. CI runs them in the `smoke`
  job against the job's preview; the empty-DB check runs after a failed step too.
- `tests/e2e/share-link.spec.ts` asserts exactly one active link before revoke and "Nie masz
  aktywnych linków." after, which holds only while it is the only spec creating links for the run
  user.
- A green run makes 5 GoTrue sign-up/sign-in requests and 2 anonymous `/shared/` requests; nothing
  enforces that count.
- Manual browser checks still listed as NEEDS HUMAN CHECK in archived changes:
  `2026-10-31-profile-taper-r2` 2.8 (delete button), `2026-11-01-share-link-copy` 2.9 (no JS) and
  2.10 (denied clipboard), `2026-10-11-dashboard-token-contract` 3.11 (dose edit/delete flow).

## Desired End State

`npm run test:e2e` runs 9 tests (plus setup and teardown) green from a cold server, makes at most 10
GoTrue requests and fails in teardown if a run exceeds that, and leaves the 6 user tables empty. Each
new test was seen to fail on a deliberate break of the behaviour it protects. CI's `smoke` job is
green with the new specs. The test plan's §6 cookbook and §4 statuses are current, `CLAUDE.md` has a
short "How we test" section, and the deferred R6/R8 work is named with change ids.

### Key Discoveries:

- Delete guard: `disabled={value !== CONFIRM_TEXT || pending}` with `CONFIRM_TEXT = "DELETE"`
  (`src/components/profile/DeleteAccountForm.tsx:8,65`): exact, case-sensitive, no trim, native
  `disabled`, disabled in server HTML. Region `aria-labelledby="danger-zone-heading"` "Strefa
  niebezpieczna" (`src/pages/profile.astro:66-76`); label "Wpisz DELETE, aby potwierdzić".
- Copy fallbacks (`src/pages/summary/share.astro`): button `#share-copy` is `hidden` in server HTML
  (`:79-82`) and unhidden only when `isSecureContext && navigator.clipboard.writeText` exist (`:126-127`);
  on `writeText` rejection the catch selects the whole field and leaves the label "Kopiuj link" and the
  status empty (`:133-137`). The page is reached only by POST from `/summary`.
- Auth validation: both forms are `noValidate`; `validate()` failing calls `preventDefault()` before
  any request (`src/components/auth/SignUpForm.tsx:64-70`, `SignInForm.tsx:49-55`). Errors render as
  `<p id="<field>-error">` linked by `aria-describedby`, with no live role (`FormField.tsx:72-89`).
  Messages from `src/lib/errors.ts`: `email_required` "Podaj adres e-mail.", `invalid_email`
  "Podaj prawidłowy adres e-mail.", `weak_password` "Hasło musi mieć co najmniej 6 znaków.",
  `passwords_mismatch` "Hasła nie są takie same.", `password_required` "Podaj hasło.".
- Dose history (`src/components/DoseHistory.astro:38-91`): per row `<details>` "Popraw tę dawkę"
  (aria-label "Popraw tę dawkę: <Drug>, <date>") with a form to `/api/doses/update`, and `<details>`
  "Usuń" (aria-label "Usuń: <Drug>, <date>") revealing a button "Usuń dawkę: <Drug>, <date>" posting
  to `/api/doses/delete`. Success keys `dose_deleted` "Usunięto dawkę.", `dose_updated` "Zapisano
  zmiany w dawce." The cycle card uses the latest remaining dose (`src/lib/services/doses.ts:20-28`,
  `cycle.ts:23-51`).
- Phases (`src/lib/services/mealplan.ts:3-29`): days 1–2 and 3–5 share the ≥ 20 g rule (same 10
  seeded meals); days 6+ drop the minimum, adding "Tradycyjne pierogi z mięsem" (18 g) and "Krem z dyni
  z prażonymi pestkami" (14 g). Labels render "Środek cyklu · dni 3–5", "Przed kolejną dawką · dni 6–7+".
- Weight: `/weight` form posts to `/api/weights` ("Data pomiaru", "Waga (kg)", "Zapisz pomiar",
  success "Zapisano pomiar."); the latest entry wins over the profile weight
  (`src/lib/services/weights.ts:61-68`); target = round(kg × 1.2) → 80 kg "96g", 90 kg "108g"
  (`src/lib/services/protein.ts:58-77`).

## What We're NOT Doing

- No E2E for taper, timeline, CSV export, meal-filter combinations, other browsers or mobile.
- No test of the insecure-context branch of the copy script.
- No server-side wrong-confirm test for account deletion (unreachable from the UI; HTTP-level).
- No CI workflow changes; no browser cache.
- No retries; no `data-testid` markup.
- No R6 (page-load error states) or R8 (input ranges, CSV formulas, share cap) work — recorded as
  deferred in §4.

## Implementation Approach

Reuse the phase-5 harness. Specs that change data get their own user, created and deleted through
`tests/e2e/support/account.ts` with an asserted `afterEach`, and seed their starting doses and weight
over HTTP so the browser steps cover only the protected behaviour. Specs that change nothing use the
run user or no user. A file-based counter under `playwright/.auth/` records every GoTrue request the
helpers make; the teardown asserts the total is within the cap.

## Critical Implementation Details

- **Counter across processes:** setup, specs and teardown can run in different worker processes, so
  the auth-request counter must live in a file (cleared by setup, appended by every helper sign-up or
  sign-in, read by teardown), not in module state. Requests made by the browser UI in
  `first-session.spec.ts` (sign-up, sign-in) must be counted too.
- **Spec order:** files run alphabetically with one worker; `share-copy-fallbacks.spec.ts` runs before
  `share-link.spec.ts` and leaves active links on the run user, so `share-link.spec.ts` must count
  only its own link.

## Phase 1: Browser checks that change no data

### Overview

Add the three no-data spec files and make the share-link spec independent of other link creators.

### Changes Required:

#### 1. Auth client validation

**File**: `tests/e2e/auth-validation.spec.ts`

**Intent**: Prove the sign-up and sign-in islands block invalid input in the browser with Polish
messages and send no request.

**Contract**: Empty storage state, no account. Record requests to `/api/auth/` during the test and
assert none. Sign-up: submit empty → "Podaj adres e-mail." and "Podaj hasło."; then an invalid email,
a 5-character password and a different confirmation → "Podaj prawidłowy adres e-mail.", "Hasło musi
mieć co najmniej 6 znaków.", "Hasła nie są takie same."; typing in the email field clears only its
error. Sign-in: submit empty → "Podaj adres e-mail." and "Podaj hasło.". Messages imported from
`ERROR_MESSAGES`. Wait for hydration before the first submit.

#### 2. Delete-account guard

**File**: `tests/e2e/delete-guard.spec.ts`

**Intent**: Prove the delete button stays disabled until the confirmation is exactly `DELETE`.

**Contract**: Run user's stored session; `/profile`, region "Strefa niebezpieczna". Disabled before
typing (server HTML) and after hydration; disabled for `delete`, ` DELETE`, `DELETE ` and `DELET`;
enabled for `DELETE`. Never clicks the button.

#### 3. Copy fallbacks

**File**: `tests/e2e/share-copy-fallbacks.spec.ts`

**Intent**: Prove the two fallback paths of the copy script.

**Contract**: Run user's session; each test creates a link from `/summary` (consent + "Utwórz link").

- Denied clipboard: an init script makes `navigator.clipboard.writeText` reject; click "Kopiuj link" →
  label still "Kopiuj link", status region empty, the "Link do podsumowania" field focused with its
  whole value selected.
- JavaScript off: a context with `javaScriptEnabled: false` and the run user's storage state; after
  creating the link the "Kopiuj link" button is not visible and the read-only field holds a
  `/shared/` URL.
- No anonymous `/shared/` visits.

#### 4. Share-link spec independence

**File**: `tests/e2e/share-link.spec.ts`

**Intent**: Stop assuming the run user has exactly one active link.

**Contract**: Identify this spec's link (e.g. the newest entry or by matching its created-at label),
assert the active-link count drops by exactly one after revoke and that revoked link's row is gone;
drop the "exactly 1" and "Nie masz aktywnych linków." assertions. Steps 4 and 6 (anonymous 200 and 404) unchanged.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests and type check pass: `npm run lint && npm test && npx astro check`
- All specs pass from a cold server: `npm run test:e2e`
- After the run the 6 user tables are empty

#### Manual Verification:

- Deliberate break: remove `e.preventDefault()` from the sign-up validation branch → auth-validation red on the no-request or URL assertion; restore
- Deliberate break: compare the confirmation case-insensitively → delete-guard red on the `delete` case; restore
- Deliberate break: remove `selectField()` from the copy script's catch → denied-clipboard test red on the selection assertion; restore
- Deliberate break: remove `hidden` from `#share-copy` in server HTML → no-JS test red; restore

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 2: Data-changing specs and the auth-request cap

### Overview

Add the dose and weight specs with their own users, and enforce the per-run GoTrue budget.

### Changes Required:

#### 1. Auth-request counter and cap

**File**: `tests/e2e/support/account.ts`, `tests/e2e/support/run-user.ts`, `tests/e2e/auth.setup.ts`,
`tests/e2e/auth.teardown.ts`, `tests/e2e/first-session.spec.ts`

**Intent**: Count every sign-up and sign-in a run makes and fail when the run exceeds the budget it
shares with both smoke scripts.

**Contract**: A counter file under `playwright/.auth/`, reset by setup, incremented by each helper
sign-up/sign-in and by the first-session UI sign-up and sign-in. `AUTH_REQUEST_CAP = 10` with a
comment naming the shared GoTrue limit (30 per 5 min, `supabase/config.toml`) and the smoke budgets
(smoke 7 + isolation ≤ 8). Teardown asserts total ≤ cap after deleting the run user and prints the
count.

#### 2. Fresh-user helper

**File**: `tests/e2e/support/account.ts`

**Intent**: Let a spec create its own signed-in user over HTTP, seed it, and delete it with an
asserted cleanup.

**Contract**: Helpers to sign up and sign in a unique `e2e-<spec>-…@gmail.com` user into a browser
context's request client, to seed a profile weight (`POST /api/profile`) and doses (`POST /api/doses`
with Warsaw dates N days ago), and the existing asserted `deleteAccount`. Dates computed from
`todayInWarsaw`, never UTC `new Date()` dates.

#### 3. Dose edit and delete

**File**: `tests/e2e/dose-edit-delete.spec.ts`

**Intent**: Prove dose corrections in the browser move the cycle day and plan to the remaining dose.

**Contract**: Own user; seed profile weight 80 and Ozempic doses today and 3 days ago. Dashboard
shows "Dzień 1 / 7". Delete today's dose via its row ("Usuń: Ozempic, <today>" → "Usuń dawkę: …") →
"Usunięto dawkę.", "Dzień 4 / 7", "Środek cyklu · dni 3–5", one history row left. Edit the remaining
dose's date to 5 days ago via its row ("Popraw tę dawkę: Ozempic, <date>" → "Zapisz zmiany") →
"Zapisano zmiany w dawce.", "Dzień 6 / 7", "Przed kolejną dawką · dni 6–7+", and "Tradycyjne pierogi
z mięsem" listed. Asserted cleanup in `afterEach`.

#### 4. Weight → protein target

**File**: `tests/e2e/weight-protein.spec.ts`

**Intent**: Prove a logged weight replaces the profile weight in today's protein target.

**Contract**: Own user; seed profile weight 80 and one dose today. Dashboard shows "96g". On
`/weight` log 90 kg for today ("Zapisz pomiar") → "Zapisano pomiar." and a "90 kg" row; dashboard
shows "108g" and the basis line mentions "90 kg". Asserted cleanup in `afterEach`.

### Success Criteria:

#### Automated Verification:

- Lint, unit tests and type check pass: `npm run lint && npm test && npx astro check`
- All specs pass from a cold server, teardown reports ≤ 10 auth requests: `npm run test:e2e`
- After the run the 6 user tables are empty

#### Manual Verification:

- Deliberate break: make `/api/doses/delete` redirect with success without deleting → dose spec red on the cycle day or row count; restore; tables empty
- Deliberate break: make the dashboard use the profile weight only (ignore entries) → weight spec red on "108g"; restore; tables empty
- Deliberate break: set `AUTH_REQUEST_CAP = 1` → teardown red with the count; restore; tables empty

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 3: CI verification

### Overview

Confirm the new specs pass in CI against the `smoke` job's preview, within the shared budgets.

### Changes Required:

No file changes expected. Push the branch, open a PR to `master`, and inspect the `smoke` job's E2E
step and empty-DB check. Fix forward on the branch if CI exposes a difference from local runs.

### Success Criteria:

#### Automated Verification:

- CI on the PR: `ci` and `smoke` green; the E2E step ran all specs; empty-DB check green

#### Manual Verification:

- The E2E step log shows the teardown's auth-request count ≤ 10 and no rate-limit errors in smoke, isolation or E2E

**Implementation Note**: After completing this phase and all automated verification passes, pause
here for manual confirmation before proceeding to the next phase.

---

## Phase 4: Test-plan phase 6 (cookbook sync)

### Overview

Bring the test plan's cookbook and statuses up to date and give agents a short "How we test" guide.

### Changes Required:

#### 1. Test plan

**File**: `context/foundation/test-plan.md`

**Intent**: Make §3–§6 describe what exists, close phase 6, and name the deferred work.

**Contract**: §3 Browser E2E row lists 9 tests and the auth cap; §6.7 adds the fresh-user data-spec
pattern, HTTP seeding, the counter and cap, the denied-clipboard init script and the no-JS context;
§6 entries checked against current files (6.1–6.9); §4 phase 6 done; R6 and R8 rows and §4 note the
deferred work as `page-load-error-states` and `input-validation-ranges`.

#### 2. Agent guide

**File**: `CLAUDE.md`

**Intent**: Add a short "How we test" section that routes an agent to the right layer and recipe.

**Contract**: A section of at most ~12 lines: layers (unit, repo-scan, route-handler, pgTAP, HTTP
smoke, E2E, mutation) with the command and the §6 recipe for each, plus the local-Supabase/worktree
rule. Link to `@context/foundation/test-plan.md` instead of repeating it.

#### 3. Replaced manual checks

**File**: `context/changes/e2e-browser-gaps/decisions.md`

**Intent**: Record which archived NEEDS HUMAN CHECK rows the new specs now cover, since archived
folders are read-only.

**Contract**: One table: archived change + row ID → spec file + test name.

### Success Criteria:

#### Automated Verification:

- Formatting passes: `npx prettier --check context/foundation/test-plan.md CLAUDE.md context/changes/e2e-browser-gaps/decisions.md`

#### Manual Verification:

- "How we test" read cold routes a new test to the right recipe in §6

---

## Testing Strategy

### Unit Tests:

- None new; the specs import copy and date helpers already unit-tested.

### Integration Tests:

- The new Playwright specs, each proven by a deliberate break.

### Manual Testing Steps:

1. Worktree with local `.dev.vars`, nothing on :4321, `npm run test:e2e`.
2. Check the 6 user tables are empty.
3. Run the break-checks listed per phase.

## Performance Considerations

About 9 tests; local runs stay around 15–20 s including the build. CI adds a few seconds to the
`smoke` job.

## Migration Notes

Not applicable.

## References

- Archived phase 5: `context/archive/2026-12-03-e2e-first-session/plan.md`, `research.md`
- Test plan: `context/foundation/test-plan.md` §1 R4, §4, §6.7, §8
- Manual checks replaced: `context/archive/2026-10-31-profile-taper-r2/decisions.md:29`,
  `context/archive/2026-11-01-share-link-copy/decisions.md:64-67`,
  `context/archive/2026-10-11-dashboard-token-contract/decisions.md:56`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Browser checks that change no data

#### Automated

- [x] 1.1 Lint, unit tests and type check pass — 21a47b2
- [x] 1.2 All specs pass from a cold server — 21a47b2
- [x] 1.3 User tables empty after the run — 21a47b2

#### Manual

- [x] 1.4 Deliberate break: no preventDefault turns auth-validation red — 21a47b2
- [x] 1.5 Deliberate break: case-insensitive confirm turns delete-guard red — 21a47b2
- [x] 1.6 Deliberate break: no select on clipboard failure turns the fallback test red — 21a47b2
- [x] 1.7 Deliberate break: visible copy button without JS turns the no-JS test red — 21a47b2

### Phase 2: Data-changing specs and the auth-request cap

#### Automated

- [x] 2.1 Lint, unit tests and type check pass — 8a1ecd8
- [x] 2.2 All specs pass from a cold server within the auth cap — 8a1ecd8
- [x] 2.3 User tables empty after the run — 8a1ecd8

#### Manual

- [x] 2.4 Deliberate break: no-op dose delete turns the dose spec red — 8a1ecd8
- [x] 2.5 Deliberate break: weight entries ignored turns the weight spec red — 8a1ecd8
- [x] 2.6 Deliberate break: cap of 1 turns teardown red — 8a1ecd8

### Phase 3: CI verification

#### Automated

- [x] 3.1 CI green on the PR with all specs and the empty-DB check — 8a1ecd8

#### Manual

- [x] 3.2 E2E log shows auth count within the cap and no rate-limit errors — 8a1ecd8

### Phase 4: Test-plan phase 6 (cookbook sync)

#### Automated

- [x] 4.1 Formatting passes — 3401386

#### Manual

- [x] 4.2 "How we test" routes a new test to the right recipe — 3401386
