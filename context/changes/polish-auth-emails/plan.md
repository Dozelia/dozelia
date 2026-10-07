# Polish auth emails Implementation Plan

## Overview

Roadmap slice S-19 (MS-03): every email the product sends is Polish. Today the repo holds no email templates, so local and hosted Supabase both send Supabase's English defaults. This plan adds Polish templates for all six Supabase auth emails, wires them into the local Supabase config, pins them with a unit test, and adds a script that applies exactly those templates to the production Supabase project and checks that production matches the repo. The slice is done only when a real email from the live project has been seen in Polish.

## Current State Analysis

- `supabase/config.toml:229-238` — the `[auth.email.template.*]` and `[auth.email.notification.*]` blocks are commented out; there is no `supabase/templates/` directory. Every email uses Supabase's built-in English template.
- `supabase/config.toml:208-209` — `enable_confirmations = false` locally, so local signup sends no email. Production may differ (roadmap Unknown, Owner: user, Block: no).
- `supabase/config.toml:97-107` — the local email catcher (`[inbucket]`, Mailpit in current CLIs) is enabled on port 54324, so emails sent by local Supabase can be read back over HTTP.
- `src/pages/api/auth/signup.ts:13` — the only email-triggering call in the app: `supabase.auth.signUp({ email, password })`, no `emailRedirectTo`, so the confirmation link redirects to `site_url`. There is no password-reset, magic-link, email-change or invite flow in `src/`.
- `.github/workflows/ci.yml:42` — CI starts local Supabase with `mailpit` excluded; `npm test` (Vitest, `vitest.config.ts` includes `src/**/*.test.ts`) already runs in CI.
- `scripts/smoke.mjs` — precedent for a zero-dependency Node script in `scripts/` driven by env vars.
- Hosted project settings (templates, sender, SMTP) live in the Supabase dashboard / Management API, outside the repo (roadmap Blocker).

## Desired End State

- `supabase/templates/` holds six Polish HTML templates: `confirmation`, `recovery`, `magic_link`, `email_change`, `invite`, `reauthentication`, each `lang="pl"`, branded "Dozelia", using the Supabase variable that carries its link or code.
- `supabase/config.toml` declares each template with a Polish subject and its `content_path`; local Supabase sends the Polish versions (visible in Mailpit).
- `npm test` fails if a template is missing, loses its required variable, drops `lang="pl"`, or contains Supabase's default English wording.
- `npm run emails:check` (read-only) reports whether the production project's subjects and template bodies equal the repo's, prints whether production requires email confirmation, and fails if any production security-notification email is enabled; `npm run emails:apply` writes only the mailer subject/template fields.
- A human has run the apply against production and received at least one real email from the live project in Polish.

### Key Discoveries:

- No app code path sends anything but signup confirmation (`src/pages/api/auth/signup.ts:13`), but the dashboard and admin API can send recovery/invite emails, and production's confirmation setting is unknown — so all six templates are translated.
- `supabase config push` would push the whole `config.toml`, including local-only `site_url = "http://127.0.0.1:3000"` (`supabase/config.toml:154`) and `enable_confirmations = false`, onto production — not usable for this.
- The `content_path` base directory differs between the two commented samples in `config.toml` (`./supabase/templates/…` vs `./templates/…`); the implementer must confirm which one the installed CLI resolves by starting local Supabase and reading the sent email.

## What We're NOT Doing

- No custom SMTP and no sender-name change — hosted Supabase's built-in sender only mails team members and is rate-limited; that is a separate decision (FOLLOW-UP in `decisions.md`).
- No Polish security-notification templates (`password_changed`, `email_changed`, …); they stay disabled, and `emails:check` fails if production turns any on.
- No new auth flows (password reset page, email change, magic link) and no `emailRedirectTo` change.
- No changes to production `site_url`, redirect URLs or `enable_confirmations`; the check only reports them.
- No translation of the pages users land on after clicking a link — S-17.
- No Supabase error-message mapping — S-18.
- No CI step that talks to the production project (needs a secret access token; out of the M-5 anchors).
- Not using `supabase config push`.

## Implementation Approach

The repo is the single source of truth: `config.toml` holds the subjects and `content_path`s, `supabase/templates/*.html` hold the bodies. One small pure module reads both (no TOML dependency — a narrow parser for the `[auth.email.template.<type>]` blocks only); the Vitest test and the production script both use it, so they cannot disagree about what "the repo's templates" are. The production script talks to the Supabase Management API `/v1/projects/{ref}/config/auth` with the user's personal access token, defaults to read-only `--check`, and only `--apply` sends a PATCH limited to the `mailer_subjects_<type>` / `mailer_templates_<type>_content` fields.

## Critical Implementation Details

- **Template copy**: auth-email wording only (greeting, one sentence on what the link/code does, the link/code, "jeśli to nie Ty, zignoruj tę wiadomość"). No health, clinical or legal statements. Subjects are fixed in this plan (Phase 1 contract) so the brief, test and production stay in step.
- **Management API field names**: confirm the exact `mailer_*` field names against a real `GET /v1/projects/{ref}/config/auth` response before writing the PATCH body; the script must refuse to apply (non-zero exit) if any expected field is absent from the GET, rather than send an unknown key.
- **Secrets**: `SUPABASE_ACCESS_TOKEN` and `SUPABASE_PROJECT_REF` come from env only; never logged, never written to disk, not added to `.env.example` values (name-only placeholders are fine).

## Phase 1: Polish templates in the repo, wired locally, pinned by a test

### Overview

Add the six templates and subjects, make local Supabase use them, and add the test that keeps them Polish.

### Changes Required:

#### 1. Email templates

**File**: `supabase/templates/{confirmation,recovery,magic_link,email_change,invite,reauthentication}.html`

**Intent**: Polish, minimal, self-contained HTML (inline styles only — email clients drop `<style>`/external CSS) for each auth email, each naming Dozelia and saying what to do if the user did not request it.

**Contract**: each file has `<html lang="pl">` and its required variable — `{{ .ConfirmationURL }}` for confirmation, recovery, magic_link, email_change, invite; `{{ .Token }}` for reauthentication. email_change may also show `{{ .NewEmail }}`.

#### 2. Local Supabase config

**File**: `supabase/config.toml`

**Intent**: Replace the commented sample at lines 229-232 with six active `[auth.email.template.<type>]` blocks, each with `subject` and `content_path`. Leave the notification sample commented. Touch nothing else in the file.

**Contract**: subjects —

- confirmation: `Potwierdź rejestrację w Dozelii`
- recovery: `Zresetuj hasło do Dozelii`
- magic_link: `Twój link do logowania w Dozelii`
- email_change: `Potwierdź zmianę adresu e-mail w Dozelii`
- invite: `Zaproszenie do Dozelii`
- reauthentication: `Twój kod potwierdzający w Dozelii`

#### 3. Shared reader

**File**: `scripts/email-templates.mjs`

**Intent**: Pure, zero-dependency ES module that, given the repo root, returns the six template types with subject, resolved content path and file content, parsed from `config.toml`'s `[auth.email.template.<type>]` blocks. Used by the test and by the Phase 2 script.

**Contract**: exports `EMAIL_TEMPLATE_TYPES` (the six names, in the order above), `REQUIRED_VARIABLE` (type → variable string), and `readEmailTemplates(repoRoot)` → `Array<{ type, subject, contentPath, html }>`; throws a clear error naming the type when a block, subject or file is missing.

**Types**: add a hand-written `scripts/email-templates.d.mts` declaring those three exports. Without it the `.ts` test's import of an untyped `.mjs` fails `astro check` (strict, no `allowJs`) and the type-checked lint rules (`no-unsafe-*`).

#### 4. Test

**File**: `src/lib/email-templates.test.ts`

**Intent**: Pin the templates so a revert to English or a broken link variable fails CI.

**Contract**: imports `scripts/email-templates.mjs`; for each of the six types asserts: block present, subject non-empty, file present, contains `lang="pl"`, contains its `REQUIRED_VARIABLE`, and contains none of Supabase's default English phrases (case-insensitive: "Confirm your signup", "Reset Password", "Follow this link", "Magic Link", "You have been invited", "Confirm Change of Email", "Confirm reauthentication", "Enter the code"). Also asserts the subject contains a Polish diacritic or "Dozeli" so an English subject cannot pass.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the new email template test: `npm test`
- Lint passes: `npm run lint`
- Build passes: `npm run build`
- Removing `lang="pl"` from one template (temporary local edit, reverted) makes `npm test` fail
- Local recovery email arrives in Mailpit with Polish subject and body (restart local Supabase with the new config, request it via `POST /auth/v1/recover` for a local user, read it at `http://127.0.0.1:54324`)
- Local magic-link and invite emails arrive in Mailpit in Polish (`POST /auth/v1/otp`; admin `POST /auth/v1/invite`)

#### Manual Verification:

- The Polish template renders legibly in a real email client (Mailpit's HTML view or a forwarded copy)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Apply to production and prove it

### Overview

Add the production check/apply script and the runbook, then a human applies it to the live project and confirms a real Polish email.

### Changes Required:

#### 1. Production script

**File**: `scripts/push-email-templates.mjs`

**Intent**: Compare (default) or apply the repo's templates to the hosted project via the Management API, touching only mailer subject/template fields.

**Contract**: env `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF` (exit non-zero with a clear message if missing). `--check` (default): `GET https://api.supabase.com/v1/projects/{ref}/config/auth`; for each type print `ok` / `differs` for subject and body (bodies compared after normalising line endings and trimming surrounding whitespace, since the API may not return the stored string byte-for-byte); print `mailer_autoconfirm`, `site_url` and whether custom SMTP is set (values that are not secrets only); exit non-zero if anything differs or any `mailer_notifications_*_enabled` is true. `--apply`: refuse if any expected field is missing from the GET, then `PATCH` the same endpoint with only `mailer_subjects_<type>` and `mailer_templates_<type>_content` for the six types, then re-run the check and exit with its result. Never print the token or full template bodies.

#### 2. npm scripts

**File**: `package.json`

**Intent**: Discoverable entry points.

**Contract**: `"emails:check": "node scripts/push-email-templates.mjs --check"`, `"emails:apply": "node scripts/push-email-templates.mjs --apply"`.

#### 3. Documentation

**File**: `CLAUDE.md` (Commands section) and `README.md` (short "Emails" note)

**Intent**: Say that email templates live in `supabase/templates/` + `config.toml`, that local changes do not reach production, and that `npm run emails:apply` then `npm run emails:check` is how they do (token from the Supabase dashboard → Account → Access Tokens).

**Contract**: one bullet in `CLAUDE.md` `## Commands`; one short section in `README.md`.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Unit tests pass: `npm test`
- `npm run emails:check` without env vars exits non-zero naming the missing variable (no stack trace)

#### Manual Verification:

- `npm run emails:apply` against production exits 0 (run by a human with a Supabase access token)
- `npm run emails:check` against production exits 0 and `mailer_autoconfirm` is recorded (all six subjects and bodies `ok`, no security notification enabled; value noted in `decisions.md`)
- A real email from the live project is received in Polish (signup confirmation if confirmations are on, otherwise a password reset sent from the dashboard to a team-member address)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `src/lib/email-templates.test.ts`: every type present, `lang="pl"`, required variable, no default English phrase, Polish subject.

### Integration Tests:

- Local Supabase + Mailpit: recovery, magic link and invite emails arrive in Polish (run by the implementer with curl; CI excludes Mailpit, so not wired into CI).

### Manual Testing Steps:

1. `npm run emails:apply` then `npm run emails:check` against production.
2. Trigger a real email from the live project to a team-member address; confirm subject and body are Polish and the link works.
3. Note in `decisions.md` which email was received and the `mailer_autoconfirm` value.

## Performance Considerations

None — static templates.

## Migration Notes

Production change is additive and reversible: re-running `emails:apply` from an earlier commit restores earlier templates; Supabase's dashboard also offers resetting a template to default.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-19, MS-03)
- Signup call: `src/pages/api/auth/signup.ts:13`
- Local email config: `supabase/config.toml:97-107`, `:202-238`
- Zero-dependency script precedent: `scripts/smoke.mjs`
- Lessons: `context/foundation/lessons.md` (CI tools must be pinned — this plan adds no CI tool)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Polish templates in the repo, wired locally, pinned by a test

#### Automated

- [x] 1.1 Unit tests pass, including the new email template test: `npm test` — a2cc6e1
- [x] 1.2 Lint passes: `npm run lint` — a2cc6e1
- [x] 1.3 Build passes: `npm run build` — a2cc6e1
- [x] 1.4 Removing `lang="pl"` from one template (temporary local edit, reverted) makes `npm test` fail — a2cc6e1
- [x] 1.5 Local recovery email arrives in Mailpit with Polish subject and body — a2cc6e1
- [x] 1.6 Local magic-link and invite emails arrive in Mailpit in Polish — a2cc6e1

#### Manual

- [ ] 1.7 The Polish template renders legibly in a real email client

### Phase 2: Apply to production and prove it

#### Automated

- [x] 2.1 Lint passes: `npm run lint` — 07816ff
- [x] 2.2 Unit tests pass: `npm test` — 07816ff
- [x] 2.3 `npm run emails:check` without env vars exits non-zero naming the missing variable — 07816ff

#### Manual

- [ ] 2.4 `npm run emails:apply` against production exits 0
- [ ] 2.5 `npm run emails:check` against production exits 0 and `mailer_autoconfirm` is recorded
- [ ] 2.6 A real email from the live project is received in Polish
