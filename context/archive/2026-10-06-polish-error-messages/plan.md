# Polish Error and Validation Messages Implementation Plan

## Overview

Roadmap slice S-18 (PRD ref MS-03): every error and validation message the user can see is in Polish, including the ones that come from Supabase on sign-in and sign-up. API routes stop passing English text (their own literals, zod defaults, Supabase `error.message`, PostgREST `error.message`) through the redirect query string. They send a short error code instead, and the page turns it into Polish text from one shared catalogue. Any code the catalogue does not know shows a Polish fallback, so English cannot reach the screen by this path.

## Current State Analysis

- Every API route redirects with English text in the query string, and the pages render it verbatim:
  - `src/pages/api/auth/signin.ts:11,16` and `src/pages/api/auth/signup.ts:11,16` pass `"Supabase is not configured"` and Supabase's `error.message` ("Invalid login credentials", "User already registered", …).
  - `src/pages/api/doses.ts:10-14,24,30,35,47`, `src/pages/api/doses/delete.ts:8,17,23,28,34`, `src/pages/api/profile.ts:9,11,16,34,40,45,66`, `src/pages/api/account/delete.ts:9,18,24,30,37` use English zod messages, English literals, zod's own English defaults (`profile.ts:11` `min(30).max(300)`, `:16` enum, `:17` union; `delete.ts:9` literal) and PostgREST/admin `error.message`.
  - Readers: `src/pages/auth/signin.astro:5`, `src/pages/auth/signup.astro:5`, `src/pages/dashboard.astro:56,103-104`, `src/pages/profile.astro:38-39` read `error` / `delete_error` straight from `Astro.url.searchParams`. Anyone can therefore put any text on these pages through the URL.
- In-browser validation messages are English: `src/components/auth/SignInForm.tsx:21-27`, `src/components/auth/SignUpForm.tsx:26-41,57-63` (including the "N more characters needed" hint), `src/components/profile/ProfileForm.tsx:30-42`.
- Supabase auth errors carry a stable `code` (`AuthError.code`, typed in `@supabase/auth-js` `lib/errors.d.ts:20`). The codes a user can hit were taken from the running local Supabase. See the evidence table in `context/changes/polish-error-messages/decisions.md`: `invalid_credentials`, `user_already_exists`, `weak_password`, `validation_failed`. `over_request_rate_limit`, `over_email_send_rate_limit`, `email_not_confirmed`, `email_exists`, `email_address_invalid` and `signup_disabled` come from the library's code list.
- `scripts/smoke.mjs:53,76` asserts only the `/auth/signin?error=` location prefix. Its `request()` helper (`:27-39`) returns status and location but no body.
- Vitest covers only `src/**/*.test.ts` (`vitest.config.ts`). Pure modules live in `src/lib/` and `src/lib/services/`. Polish copy already exists as constants in `src/lib/config-status.ts:15` and `src/lib/services/protein.ts`.

## Desired End State

- Each error redirect carries `?error=<code>` (or `?delete_error=<code>`), where `<code>` is a key of one Polish catalogue in `src/lib/errors.ts`.
- Each page that shows a server error resolves it with `errorMessage(code)`. A known code shows its Polish text. A missing parameter shows nothing. Any other value shows the Polish fallback, never the raw value.
- Supabase auth errors are mapped by `error.code`. An unmapped or missing code shows the Polish fallback.
- The sign-in, sign-up and profile forms show their in-browser validation messages in Polish, taken from the same catalogue.
- Verified by unit tests on the catalogue and mappers, by a source scan proving that no API route passes `error.message` or an English literal to a redirect, and by smoke steps against a running server.

### Key Discoveries:

- Supabase returns `validation_failed` for both a malformed email and a missing password (`decisions.md` evidence), so it maps to one combined "check email and password" message, not an email-only one.
- Sign-in with an empty password returns `invalid_credentials`, not `validation_failed`. The client validation catches it before submit anyway.
- `src/pages/api/account/delete.ts` uses its own query parameter, `delete_error`, read at `src/pages/profile.astro:39`. Keep that split.
- The pattern to follow is Polish UI copy kept as exported constants in the owning `src/lib` module and pinned by its unit test (lessons.md: "Pin required clinical disclaimer wording…"; `src/lib/services/protein.ts`).

## What We're NOT Doing

- Labels, titles, placeholders, buttons, `aria-label`s, success notices ("Saved.", "Profile updated successfully.") and the `lang` attribute. These are screen copy and belong to S-17 (`polish-screen-copy`).
- Auth emails, which are S-19.
- Changing the `DELETE` confirmation word or any validation rule (password length 6, weight 30–300, date rules). Only the wording changes.
- zod's built-in Polish locale (`z.locales.pl()`). Messages are explicit catalogue codes instead.
- Hammering the rate limit or turning on email confirmation to observe those codes live. They are mapped from the library's code list and covered by unit tests.

## Prerequisite: merge the milestone branch first

Implementation starts by merging `milestone/polish-and-performance` into this branch (`git merge milestone/polish-and-performance`). Slice S-17 (`polish-screen-copy`) is merged there before this slice is implemented, and it edits the same forms and pages (`SignInForm.tsx`, `SignUpForm.tsx`, `ProfileForm.tsx`, `DeleteAccountForm.tsx`, `dashboard.astro`, `profile.astro`). Resolve any conflict by keeping S-17's labels and copy and layering this slice's error handling on top. After the merge, re-read each touched file: line numbers in this plan are from before the merge, so locate edits by symbol, not by line.

## Implementation Approach

Error codes travel through the URL, and Polish text lives in one catalogue. The catalogue is a pure module that the server routes, the Astro pages and the React islands all import. Its unit test pins every message and proves the fallback. The fallback is the only branch for anything unknown, so it is the default path that the roadmap risk asks for. Raw server errors (Supabase, PostgREST) are no longer shown, so they are written to `console.error` instead. This keeps them in Cloudflare's request logs, with no email or other user data in the log line.

## Phase 1: Polish error catalogue and mappers

### Overview

Create the single source of Polish error and validation text, plus the functions that turn a query value, a Supabase auth error or a zod error into a catalogue code.

### Changes Required:

#### 1. Error catalogue

**File**: `src/lib/errors.ts` (new)

**Intent**: Hold every user-visible error and validation message as Polish constants keyed by a code, and expose the mapping functions used by routes, pages and forms.

**Contract**:

- `ERROR_MESSAGES` is a `const` record, and `type ErrorCode = keyof typeof ERROR_MESSAGES`. Initial codes and wording:

  | Code                        | Polish text                                                 |
  | --------------------------- | ----------------------------------------------------------- |
  | `invalid_credentials`       | Nieprawidłowy adres e-mail lub hasło.                       |
  | `email_taken`               | Konto z tym adresem e-mail już istnieje.                    |
  | `weak_password`             | Hasło musi mieć co najmniej 6 znaków.                       |
  | `invalid_email`             | Podaj prawidłowy adres e-mail.                              |
  | `check_credentials`         | Sprawdź adres e-mail i hasło.                               |
  | `rate_limited`              | Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.        |
  | `email_not_confirmed`       | Potwierdź adres e-mail, zanim się zalogujesz.               |
  | `signup_disabled`           | Rejestracja jest obecnie wyłączona.                         |
  | `service_unavailable`       | Usługa jest chwilowo niedostępna. Spróbuj ponownie później. |
  | `not_signed_in`             | Zaloguj się, aby kontynuować.                               |
  | `save_failed`               | Nie udało się zapisać zmian. Spróbuj ponownie.              |
  | `dose_delete_failed`        | Nie udało się usunąć wpisu. Spróbuj ponownie.               |
  | `account_delete_failed`     | Nie udało się usunąć konta. Spróbuj ponownie.               |
  | `confirm_delete`            | Wpisz DELETE, aby potwierdzić.                              |
  | `drug_required`             | Wybierz lek.                                                |
  | `date_invalid`              | Podaj prawidłową datę.                                      |
  | `date_in_future`            | Data dawki nie może być w przyszłości.                      |
  | `dose_invalid`              | Nieprawidłowy wpis dawki.                                   |
  | `weight_required`           | Podaj swoją wagę.                                           |
  | `weight_format`             | Podaj liczbę z co najwyżej jedną cyfrą po przecinku.        |
  | `weight_range`              | Podaj wartość od 30 do 300 kg.                              |
  | `email_required`            | Podaj adres e-mail.                                         |
  | `password_required`         | Podaj hasło.                                                |
  | `password_confirm_required` | Powtórz hasło.                                              |
  | `passwords_mismatch`        | Hasła nie są takie same.                                    |
  | `invalid_input`             | Nieprawidłowe dane. Sprawdź formularz i spróbuj ponownie.   |
  | `unexpected`                | Coś poszło nie tak. Spróbuj ponownie.                       |

- `errorMessage(code: string | null | undefined): string | null` returns `null` for a missing or empty value, `ERROR_MESSAGES[code]` for a known code, and `ERROR_MESSAGES.unexpected` for anything else. It never returns its input. The lookup must use `Object.hasOwn(ERROR_MESSAGES, code)`, not `code in ERROR_MESSAGES` or a bare index, so prototype keys such as `constructor` or `toString` fall back instead of returning a function.
- `authErrorCode(error: { code?: string } | null | undefined): ErrorCode` maps:
  - `invalid_credentials` → `invalid_credentials`
  - `user_already_exists` and `email_exists` → `email_taken`
  - `weak_password` → `weak_password`
  - `email_address_invalid` → `invalid_email`
  - `validation_failed` → `check_credentials`
  - `over_request_rate_limit` and `over_email_send_rate_limit` → `rate_limited`
  - `email_not_confirmed` → `email_not_confirmed`
  - `signup_disabled` → `signup_disabled`
  - anything else, including no code → `unexpected`
- `validationErrorCode(error: { issues: ZodIssue[] }): ErrorCode` returns the first issue's message if it is a known code, otherwise `invalid_input`. An `invalid_union` issue carries a generic message and its real causes in `issue.errors` (`$ZodIssue[][]`, zod 4); descend into those and return the first known code found. Without this, `goal_weight=500` (`z.union([z.literal(""), decimalKg])` in `profile.ts`) would show the generic text instead of `weight_range`.
- `passwordCharsMissing(n: number): string` is the Polish sign-up hint. "Brakuje" takes the genitive, so 1 → "Brakuje jeszcze 1 znaku" and every other count → "Brakuje jeszcze N znaków" (e.g. "Brakuje jeszcze 3 znaków").
- `weight_range` and `weight_required` text must agree with `MIN_WEIGHT`/`MAX_WEIGHT` in `ProfileForm.tsx` (30/300) and `profile.ts`. `weak_password` text must agree with `MIN_PASSWORD_LENGTH` (6) and `supabase/config.toml` `minimum_password_length = 6`.

#### 2. Unit tests

**File**: `src/lib/errors.test.ts` (new)

**Intent**: Pin the wording and prove that the fallback is the default path.

**Contract**:

- Snapshot-free equality on each catalogue message.
- `errorMessage`:
  - unknown value (`"Invalid login credentials"`, `"<script>"`) → `unexpected` text
  - `null` or `""` → `null`
  - known code → its text
- `authErrorCode`: each observed Supabase code → expected code. An unknown code, `undefined` code and `null` error → `unexpected`.
- `errorMessage("constructor")` and `errorMessage("toString")` → `unexpected` text.
- `validationErrorCode`: a known-code message passes through, a zod-default English message → `invalid_input`, and an `invalid_union` issue whose nested errors hold `weight_range` → `weight_range`.
- `passwordCharsMissing` for 1, 2, 5.
- Every catalogue value differs from its key, and no value is the empty string.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`

#### Manual Verification:

- Polish wording in `ERROR_MESSAGES` reads naturally to a native speaker (no clinical or legal claims introduced)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: API routes send codes, pages render Polish

### Overview

Switch every error redirect to a catalogue code and every page reader to `errorMessage()`, then prove it by a source scan and by smoke steps against a running server.

### Changes Required:

#### 1. Auth routes

**Files**: `src/pages/api/auth/signin.ts`, `src/pages/api/auth/signup.ts`

**Intent**: Redirect with `service_unavailable` when Supabase is unconfigured, and with `authErrorCode(error)` when Supabase returns an error. When the mapped code is `unexpected`, log the raw `error.code`/`error.status`/`error.message` with `console.error` (no email).

**Contract**: `/auth/signin?error=<ErrorCode>` and `/auth/signup?error=<ErrorCode>`. Success redirects are unchanged.

#### 2. Data routes

**Files**: `src/pages/api/doses.ts`, `src/pages/api/doses/delete.ts`, `src/pages/api/profile.ts`, `src/pages/api/account/delete.ts`

**Intent**: Every zod message becomes a catalogue code, and parse failures redirect with `validationErrorCode(parsed.error)`:

- `drug_required`, `date_invalid`, `date_in_future`, `dose_invalid`, `confirm_delete`
- `weight_format` on the regex
- `weight_range` on `min`/`max`

The remaining literals and error cases map as follows:

- Unconfigured client → `service_unavailable`
- No user → `not_signed_in`
- PostgREST or admin error → `save_failed` (doses insert, profile update), `dose_delete_failed` or `account_delete_failed`

Log the raw error with `console.error`.

**Contract**: The query parameter names and success redirects are unchanged (`/dashboard?error=`, `/profile?error=`, `/profile?delete_error=`). No route reads `error.message` or `issues[0]?.message` into a redirect.

#### 3. Page readers

**Files**: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/dashboard.astro`, `src/pages/profile.astro`

**Intent**: Wrap each `searchParams.get("error" | "delete_error")` in `errorMessage()` so that only catalogue text renders.

**Contract**: The props passed to `SignInForm`, `SignUpForm`, `ProfileForm` and `DeleteAccountForm` (`serverError` / `error`) keep their `string | null` type.

#### 4. Source scan test

**File**: `src/lib/errors.test.ts` (extend)

**Intent**: Fail CI if a route starts passing raw or English text again.

**Contract**:

- Read every `.ts` file under `src/pages/api/` with `node:fs`.
- Assert that no `context.redirect(...)` call contains `error.message` (match on the redirect call, not the whole file: `console.error` lines legitimately log `error.message`).
- Assert that none contains `issues[0]?.message`.
- Assert that none contains `encodeURIComponent("`, which would mean a hard-coded literal instead of a code variable.
- Assert that `errorMessage` is imported by each of the four pages listed above.

#### 5. Smoke steps

**File**: `scripts/smoke.mjs`

**Intent**: Prove the end-to-end path against a running server, including the Supabase mapping.

**Contract**:

- `request()` also returns `body` (text).
- The step format gains an optional `bodyIncludes` / `bodyExcludes` check.
- Tighten `signin rejects wrong password` and `signin is rejected after account deletion` to the location prefix `/auth/signin?error=invalid_credentials`.
- Add `signup rejects existing email` (POST the same email again → `/auth/signup?error=email_taken`).
- Add `signin page shows Polish error`: GET `/auth/signin?error=invalid_credentials`, body includes `Nieprawidłowy adres e-mail lub hasło.`
- Add `signin page hides raw query text`: GET `/auth/signin?error=Invalid%20login%20credentials`, body includes the `unexpected` text and excludes `Invalid login credentials`.
- Keep the smoke test dependency-free, and keep the account-deletion cleanup as the last account step.

### Success Criteria:

#### Automated Verification:

- Unit tests including the source scan pass: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Build passes: `npm run build`
- Smoke passes against a local preview with local Supabase: `npm run build && npm run preview` then `npm run smoke`
- curl `POST /api/doses` with a future `dose_date` while signed in redirects to `/dashboard?error=date_in_future`, and the dashboard HTML contains `Data dawki nie może być w przyszłości.`
- curl `POST /api/profile` with `weight=500` while signed in redirects to `/profile?error=weight_range`, and the profile HTML contains `Podaj wartość od 30 do 300 kg.`
- curl `POST /api/profile` with a valid `weight` and `goal_weight=500` also redirects to `/profile?error=weight_range` (union path)

#### Manual Verification:

- In a browser, a wrong password on `/auth/signin` shows the Polish message in the red server-error box

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: In-browser validation messages in Polish

### Overview

Replace the English client-side validation strings in the React forms with catalogue text.

### Changes Required:

#### 1. Sign-in and sign-up forms

**Files**: `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx`

**Intent**: Use the following catalogue entries in the `validate()` functions:

- `email_required`, `invalid_email`, `password_required`
- `weak_password`, used when the password is too short
- `password_confirm_required`, `passwords_mismatch`

Replace the "N more character(s) needed" hint with `passwordCharsMissing(n)`.

**Contract**: The validation rules are unchanged, and so are the `errors` state shape and the `FormField` `error` prop.

#### 2. Profile form

**File**: `src/components/profile/ProfileForm.tsx`

**Intent**: `validateWeight` returns `weight_required`, `weight_format` or `weight_range` text from the catalogue.

**Contract**: `validateWeight(value, required): string | undefined` is unchanged.

### Success Criteria:

#### Automated Verification:

- No English validation literal remains in the three forms: `grep -nE '"(Email is required|Enter a valid|Password is required|Password must|Please confirm|Passwords do not|Weight is required|Enter a number|Enter a value)' src/components` returns nothing
- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Build passes: `npm run build`

#### Manual Verification:

- In a browser, submitting empty sign-in and sign-up forms shows Polish field errors
- In a browser, typing a 3-character password on sign-up shows "Brakuje jeszcze 3 znaków"
- In a browser, mismatched confirm password shows "Hasła nie są takie same."
- In a browser, a weight of 500 on `/profile` shows the Polish range error before submit

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- Catalogue wording pinned. `errorMessage` fallback for unknown and raw English values. `authErrorCode` for every observed and library-listed Supabase code, plus unknown and missing. `validationErrorCode` passthrough and fallback. Polish plural hint.
- Source scan over `src/pages/api/**/*.ts` so a future route cannot pass `error.message` through.

### Integration Tests:

- `npm run smoke`: Supabase `invalid_credentials` and `user_already_exists` come back as codes and render as Polish, and raw query text is never echoed.

### Manual Testing Steps:

1. Sign in with a wrong password and see the Polish message.
2. Sign up with an existing email and see "Konto z tym adresem e-mail już istnieje."
3. Open `/auth/signin?error=hello` and see the Polish fallback, not "hello".
4. Submit empty forms and see the Polish field errors.

## Performance Considerations

None. A constant lookup replaces string passthrough.

## Migration Notes

Old bookmarked URLs carrying English `?error=` text now show the Polish fallback, which is intended.

## References

- Roadmap slice: `context/foundation/roadmap.md` S-18
- Decisions and Supabase evidence: `context/changes/polish-error-messages/decisions.md`
- Pattern for Polish constants plus pinned test: `src/lib/services/protein.ts`, `src/lib/services/protein.test.ts`
- Supabase error codes: `node_modules/@supabase/auth-js/dist/module/lib/error-codes.d.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Polish error catalogue and mappers

#### Automated

- [x] 1.1 Unit tests pass: `npm test` — cd90cd5
- [x] 1.2 Lint passes: `npm run lint` — cd90cd5

#### Manual

- [ ] 1.3 Polish wording in `ERROR_MESSAGES` reads naturally to a native speaker (no clinical or legal claims introduced)

### Phase 2: API routes send codes, pages render Polish

#### Automated

- [x] 2.1 Unit tests including the source scan pass: `npm test` — 7dbe606
- [x] 2.2 Lint passes: `npm run lint` — 7dbe606
- [x] 2.3 Astro type check passes: `npx astro check` — 7dbe606
- [x] 2.4 Build passes: `npm run build` — 7dbe606
- [x] 2.5 Smoke passes against a local preview with local Supabase: `npm run smoke` — 7dbe606
- [x] 2.6 curl future `dose_date` → `/dashboard?error=date_in_future` and Polish text in dashboard HTML — 7dbe606
- [x] 2.7 curl `weight=500` → `/profile?error=weight_range` and Polish text in profile HTML — 7dbe606
- [x] 2.8 curl valid `weight` with `goal_weight=500` → `/profile?error=weight_range` (union path) — 7dbe606

#### Manual

- [ ] 2.9 In a browser, a wrong password on `/auth/signin` shows the Polish message in the red server-error box

### Phase 3: In-browser validation messages in Polish

#### Automated

- [x] 3.1 No English validation literal remains in the three forms (grep returns nothing) — 1ca8f99
- [x] 3.2 Unit tests pass: `npm test` — 1ca8f99
- [x] 3.3 Lint passes: `npm run lint` — 1ca8f99
- [x] 3.4 Astro type check passes: `npx astro check` — 1ca8f99
- [x] 3.5 Build passes: `npm run build` — 1ca8f99

#### Manual

- [ ] 3.6 In a browser, submitting empty sign-in and sign-up forms shows Polish field errors
- [ ] 3.7 In a browser, typing a 3-character password on sign-up shows "Brakuje jeszcze 3 znaków"
- [ ] 3.8 In a browser, mismatched confirm password shows "Hasła nie są takie same."
- [ ] 3.9 In a browser, a weight of 500 on `/profile` shows the Polish range error before submit
