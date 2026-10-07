# Decisions — polish-error-messages (S-18)

Auto-answered questions from the unattended run. Format: `- <phase> — <question> → <chosen option> — <why>`.

- plan — Does the complexity assessment match (MEDIUM, 5 decisions)? → ⭐ Recommended: 5 questions — 4 API routes + 3 client forms + 2 pages touched; no data model change.
- plan — How should errors travel from API route to page? → ⭐ Recommended: an error code in the redirect query (`?error=<code>`), turned into Polish text on the page by one shared catalogue — the page can then never show English text from the URL; an unknown or hand-typed code shows the Polish fallback, so the fallback really is the default path the roadmap risk asks for. Smoke test checks only the `?error=` prefix, so it keeps working.
- plan — What do we map Supabase auth errors by? → ⭐ Recommended: `AuthError.code` (stable machine codes), not the English `message` text — codes were observed from the running local Supabase (see evidence below); message text can change between GoTrue versions.
- plan — How do zod validation messages become Polish? → ⭐ Recommended: every schema message is an explicit error code from the catalogue; any issue whose message is not a known code (zod defaults such as min/max/enum) maps to the generic `invalid_input` Polish text — rather than `z.config(z.locales.pl())`, whose wording we would not control or test.
- plan — Are client-side (in-browser) validation messages in the sign-in, sign-up and profile forms in scope? → ⭐ Recommended: yes, error/validation strings only (including the sign-up "N more characters needed" hint) — the roadmap outcome says "every error and validation message"; labels, titles, buttons and success notices stay with S-17.
- plan — Does this phase breakdown look right? → ⭐ Recommended: Approve phases — catalogue first (pure, unit-testable), then server routes + pages, then client forms.

## Evidence — Supabase auth errors from the running service (resolves the S-18 Unknown)

Probed local Supabase (`http://127.0.0.1:54321/auth/v1`, config `minimum_password_length = 6`) on 2026-10-06 with a throwaway account `probe-s18-…@example.com`, deleted afterwards via the admin API (HTTP 200).

| Action                          | HTTP | `error_code`          | English `msg`                                    |
| ------------------------------- | ---- | --------------------- | ------------------------------------------------ |
| sign-up, password `abc`         | 422  | `weak_password`       | Password should be at least 6 characters.        |
| sign-up, email `notanemail`     | 400  | `validation_failed`   | Unable to validate email address: invalid format |
| sign-up, empty password         | 400  | `validation_failed`   | Signup requires a valid password                 |
| sign-up, existing email         | 422  | `user_already_exists` | User already registered                          |
| sign-in, wrong password         | 400  | `invalid_credentials` | Invalid login credentials                        |
| sign-in, unknown email          | 400  | `invalid_credentials` | Invalid login credentials                        |
| sign-in, empty password         | 400  | `invalid_credentials` | Invalid login credentials                        |
| sign-in, empty email + password | 400  | `validation_failed`   | missing email or phone                           |

Not triggered (would need hammering the rate limit or production config), taken from `@supabase/auth-js` `error-codes.d.ts`: `over_request_rate_limit`, `over_email_send_rate_limit`, `email_not_confirmed` (production may have email confirmation on), `email_exists`, `email_address_invalid`, `signup_disabled`. Anything else falls to the Polish fallback.

## FOLLOW-UP

- FOLLOW-UP: S-17 (`polish-screen-copy`) runs in parallel and edits the same files (`SignInForm.tsx`, `SignUpForm.tsx`, `ProfileForm.tsx`, `DeleteAccountForm.tsx`, `dashboard.astro`, `profile.astro`) for labels/titles; expect merge conflicts on those files when the milestone branch merges both slices.
- FOLLOW-UP: S-17's English-string scan should treat `src/lib/errors.ts` as Polish source of truth and not need allow-list entries for it.

## NEEDS HUMAN CHECK

(Filled in during implementation.)

## Plan review (2026-10-06)

- plan-review — F1 S-17 merge conflict risk → ⭐ add "Prerequisite: merge milestone/polish-and-performance first" section, keep S-17 copy — orchestrator instruction, lowest risk.
- plan-review — F2 prototype-key lookup → Object.hasOwn + tests — smallest safe fix.
- plan-review — F3 union errors on goal_weight → descend into invalid_union nested errors (vs. rewriting the schema) — smaller scope, no validation rule change.
- plan-review — F4 source scan scope → match on redirect calls only — keeps console.error logging allowed.
- plan-review — Phase "pause for human confirmation" notes → left as is; browser-only items will go under NEEDS HUMAN CHECK at implementation, not waited on.
