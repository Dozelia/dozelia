# Polish auth emails — Plan Brief

> Full plan: `context/changes/polish-auth-emails/plan.md`

## What & Why

Roadmap S-19 (MS-03): every email Dozelia sends must be Polish. Today both local and hosted Supabase send their built-in English emails, and templates in the repo alone would only change the local stack — so the slice also needs a repeatable way to put them on the production project and check they are there.

## Starting Point

No `supabase/templates/`; the template blocks in `supabase/config.toml` are commented out. The app itself only triggers signup confirmation (`src/pages/api/auth/signup.ts:13`); local confirmations are off, production's setting is unknown.

## Desired End State

Six Polish auth email templates live in the repo, local Supabase sends them, a unit test keeps them Polish, and `npm run emails:apply` / `emails:check` put them on and verify them against the production project. A human has received a real Polish email from the live project.

## Key Decisions Made

| Decision               | Choice                                                                                                      | Why (1 sentence)                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Which emails           | All six auth emails (confirmation, recovery, magic_link, email_change, invite, reauthentication)            | Which ones production sends is unknown and the dashboard can send recovery/invite; six short files close the gap regardless. |
| Security notifications | Not translated; check fails if production enables any                                                       | They are off by default and no flow needs them.                                                                              |
| Path to production     | Zero-dependency Management API script, read-only `--check` by default, `--apply` patches only mailer fields | `supabase config push` would overwrite production `site_url` and confirmation settings with local values.                    |
| Automated check        | Vitest test over `config.toml` + templates (lang, variable, no default English phrases, Polish subject)     | Runs in existing `npm test` CI with no new tooling.                                                                          |
| Subjects               | Fixed in the plan (e.g. `Potwierdź rejestrację w Dozelii`)                                                  | Keeps test, repo and production in step.                                                                                     |

## Scope

**In scope:** six HTML templates + subjects, `config.toml` wiring, shared reader module, unit test, check/apply script + npm scripts, short docs.

**Out of scope:** custom SMTP / Polish sender name, new auth flows, production `site_url` or confirmation settings, landing pages (S-17), error messages (S-18), CI against production.

## Architecture / Approach

`config.toml` (subjects, paths) + `supabase/templates/*.html` (bodies) are the source of truth → `scripts/email-templates.mjs` reads them → used by `src/lib/email-templates.test.ts` (CI) and `scripts/push-email-templates.mjs` (human, against `api.supabase.com/v1/projects/{ref}/config/auth`).

## Phases at a Glance

| Phase                            | What it delivers                                                   | Key risk                                                                |
| -------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| 1. Templates, local wiring, test | Polish emails from local Supabase (seen in Mailpit), CI-pinned     | `content_path` base dir differs between CLI samples — verify by sending |
| 2. Production apply + proof      | Check/apply script; human applies and receives a real Polish email | Management API field names must match a real GET; needs a human token   |

**Prerequisites:** Docker for local Supabase; for Phase 2 manual steps, a Supabase personal access token and the production project ref.
**Estimated effort:** ~1 session across 2 phases, plus a short human step.

## Open Risks & Assumptions

- Hosted Supabase's built-in sender mails only team members and is rate-limited; real users need custom SMTP (FOLLOW-UP).
- Production may have confirmations off; then the proof email is a dashboard-sent password reset.
- Links point at production `site_url`; the check prints it but this slice does not change it.

## Success Criteria (Summary)

- `npm test` fails if any template stops being Polish or loses its link/code.
- `npm run emails:check` against production exits 0.
- A real email from the live project has been seen in Polish.
