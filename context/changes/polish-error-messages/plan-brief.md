# Polish Error and Validation Messages — Plan Brief

> Full plan: `context/changes/polish-error-messages/plan.md`
> Decisions log: `context/changes/polish-error-messages/decisions.md`

## What & Why

Roadmap slice S-18 (MS-03): every error and validation message is shown in Polish, including the ones that come from sign-in and sign-up. Today the API routes pass English text (their own literals, zod defaults and Supabase's `error.message`) to the page through the redirect query string. Passing raw text through is exactly how English leaks in.

## Starting Point

Six API routes redirect with English `?error=<text>`, and four pages render that query value as it is. Anyone can put arbitrary text on those pages through the URL. The sign-in, sign-up and profile React forms also validate in English inside the browser.

## Desired End State

Routes redirect with `?error=<code>`. Pages render Polish text from one catalogue (`src/lib/errors.ts`), and any unknown value shows a Polish fallback. Supabase auth errors are mapped by their stable `code`. The in-browser form validation uses the same Polish catalogue. Tests pin the wording and prove that the fallback is the default path.

## Key Decisions Made

| Decision              | Choice                                                                                                                                                                                                               | Why (1 sentence)                                                                                          | Source                |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | --------------------- |
| Transport             | Error code in the query, Polish text on the page                                                                                                                                                                     | The page can never echo English or arbitrary URL text, and anything unknown falls to the Polish fallback. | Plan                  |
| Supabase mapping key  | `AuthError.code`                                                                                                                                                                                                     | Codes are stable, and English message text can change between GoTrue versions.                            | Plan                  |
| Which Supabase errors | Observed live: `invalid_credentials`, `user_already_exists`, `weak_password`, `validation_failed`, plus library-listed rate-limit, `email_not_confirmed`, `email_exists`, `email_address_invalid`, `signup_disabled` | The roadmap requires codes taken from the running service, not guessed.                                   | Plan (probe evidence) |
| zod messages          | Explicit catalogue codes, unknown → `invalid_input`                                                                                                                                                                  | Every message is intentional and tested, unlike `z.locales.pl()`.                                         | Plan                  |
| Client validation     | In scope (errors and hints only)                                                                                                                                                                                     | The outcome says "every error and validation message".                                                    | Plan                  |
| Raw server errors     | `console.error` without user data                                                                                                                                                                                    | Hiding them from the UI must not hide them from the logs.                                                 | Plan                  |

## Scope

**In scope:** API route error redirects, page error readers, the Supabase auth error mapping, zod messages, in-browser validation messages in the sign-in, sign-up and profile forms, unit tests, a source scan and smoke steps.

**Out of scope:** labels, titles, buttons, success notices and `lang` (all S-17), emails (S-19), and any change to validation rules or to the `DELETE` confirm word.

## Architecture / Approach

`src/lib/errors.ts` exports the `ERROR_MESSAGES` record and these functions:

- `errorMessage(code)`, which returns Polish text, or the fallback for anything unknown
- `authErrorCode(error)`, which maps a Supabase auth error to a catalogue code
- `validationErrorCode(zodError)`, which maps a zod error to a catalogue code
- `passwordCharsMissing(n)`, which builds the Polish sign-up length hint

Routes call the mappers and redirect with the resulting code. Astro pages call `errorMessage()` on the query value. The React forms import the text directly.

## Phases at a Glance

| Phase                    | What it delivers                                              | Key risk                                                            |
| ------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------- |
| 1. Catalogue and mappers | Pure Polish catalogue with unit tests, fallback proved        | Wording drifts from the real rules (6 chars, 30–300 kg)             |
| 2. Routes and pages      | Codes in redirects, Polish on pages, source scan, smoke steps | A missed route still passes `error.message`, which the scan catches |
| 3. Client validation     | Polish in-browser messages                                    | Merge overlap with S-17 in the same form files                      |

**Prerequisites:** local Supabase running (`npx supabase start`) for the smoke and curl checks.
**Estimated effort:** about 1 session across 3 small phases.

## Open Risks & Assumptions

- S-17 edits the same form and page files in parallel, so expect merge conflicts at the milestone merge. This is recorded as a FOLLOW-UP.
- The rate-limit and `email_not_confirmed` codes are mapped but not observed live, so unit tests cover them.
- The Polish wording needs a native-speaker read (manual check 1.3).

## Success Criteria (Summary)

- A wrong password, an existing email and every form validation error show Polish text.
- `/auth/signin?error=<anything English>` shows the Polish fallback, never the English text.
- CI fails if an API route passes `error.message` or an English literal to a redirect.
