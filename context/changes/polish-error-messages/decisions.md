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

- 1.3 — native speaker: read every value of `ERROR_MESSAGES` in `src/lib/errors.ts` (wording, genitive "Brakuje jeszcze 1 znaku / N znaków", no clinical or legal claim). Who: native Polish speaker.
- 2.9 — browser user: on `/auth/signin` submit a wrong password; the red server-error box must show "Nieprawidłowy adres e-mail lub hasło." (server redirect + page render verified by smoke/curl; the visual box is not).
- 3.6 — browser user: submit empty `/auth/signin` and `/auth/signup`; field errors must be Polish ("Podaj adres e-mail.", "Podaj hasło.", "Powtórz hasło.").
- 3.7 — browser user: type a 3-character password on `/auth/signup`; hint must read "Brakuje jeszcze 3 znaków".
- 3.8 — browser user: mismatched confirm password on `/auth/signup` must show "Hasła nie są takie same."
- 3.9 — browser user: weight 500 on `/profile` must show "Podaj wartość od 30 do 300 kg." before submit.

## Implementation run (2026-10-07)

- implement — Exec mode (delegate vs in-context) → in context — smallest slice, edits are small and the autonomy contract says no pauses.
- implement — Manual pause at phase end → skipped, manual rows left unticked and listed above — contract overrides the pause notes.
- implement — Roadmap `in-progress` flip → not done — the contract forbids staging `roadmap.md`, and the flip would leave it dirty.
- implement — merge `milestone/polish-and-performance` → clean, no conflicts.
- implement — S-17 had already translated the form validation strings; phase 3 still switched them to the catalogue so wording has one source. This changes sign-up "Potwierdź hasło" to "Powtórz hasło." and "Wpisz jeszcze N znaki" to "Brakuje jeszcze N znaków", as the plan specifies.
- implement — `no-console` warnings on the planned `console.error` calls → per-line `eslint-disable-next-line` with a reason, rule left as is.
- verified (2.5) `npm run smoke` against `npm run preview` on port 4399 with local Supabase: 14/14 pass.
- verified (2.6) future `dose_date` → `/dashboard?error=date_in_future`; dashboard HTML with that code contains "Data dawki nie może być w przyszłości." (my first attempt used an invalid drug value `semaglutide`, which correctly gave `drug_required`; rerun with `ozempic`).
- verified (2.7, 2.8) `weight=500` and `weight=80&goal_weight=500` → `/profile?error=weight_range`; profile HTML contains "Podaj wartość od 30 do 300 kg.".
- verified deliberate-break checks: weakening `Object.hasOwn` and adding `error.message` to a redirect each turned a test red; both restored before commit.
- FOLLOW-UP: `.dev.vars` was created in this worktree with local Supabase keys (gitignored) to run the preview.

## Plan review (2026-10-06)

- plan-review — F1 S-17 merge conflict risk → ⭐ add "Prerequisite: merge milestone/polish-and-performance first" section, keep S-17 copy — orchestrator instruction, lowest risk.
- plan-review — F2 prototype-key lookup → Object.hasOwn + tests — smallest safe fix.
- plan-review — F3 union errors on goal_weight → descend into invalid_union nested errors (vs. rewriting the schema) — smaller scope, no validation rule change.
- plan-review — F4 source scan scope → match on redirect calls only — keeps console.error logging allowed.
- plan-review — Phase "pause for human confirmation" notes → left as is; browser-only items will go under NEEDS HUMAN CHECK at implementation, not waited on.

## Implementation review (2026-10-11)

- impl-review — How to proceed after the review? → Triage findings now — the autonomy contract requires triage in this run.
- impl-review — F1 (WARNING, LOW) catalogue numbers not tied to validation bounds → Fix now: a unit test pins 6 / 30–300 against SignUpForm, ProfileForm, api/profile.ts and supabase/config.toml — LOW impact WARNING, so the triage rule says fix. Verified: changing MAX_WEIGHT to 250 turned the test red, then the value was restored.
- impl-review — F2 (OBSERVATION) validationErrorCode searches every issue → Skip — benign, and this class does not appear in lessons.md or another slice's review.
- impl-review — F3 (OBSERVATION) source scan misses indirect raw text → Skip — the page-side errorMessage fallback still blocks it, and the class has no precedent.
- impl-review — Manual rows 1.3, 2.9, 3.6–3.9 → still unticked, already listed under NEEDS HUMAN CHECK above. Nothing new was verified in a browser.
