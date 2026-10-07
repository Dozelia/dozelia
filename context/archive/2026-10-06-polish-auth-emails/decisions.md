# Decisions — polish-auth-emails (unattended run)

- new — Next step after creating the change folder → `/10x-plan polish-auth-emails` — default; lead asked for plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — one config file, new static templates, one small script; the only real decisions are which templates, how production gets them, how they are checked, and the phase split.
- plan — Which emails get Polish templates? → "⭐ Recommended: all six Supabase auth emails — confirmation, recovery, magic_link, email_change, invite, reauthentication (Recommended)" — the app's own code only triggers signup confirmation (`src/pages/api/auth/signup.ts:13`), but which emails production actually sends is an open Unknown and the dashboard/admin can send recovery and invite; translating all six closes the gap whatever the live settings are, at the cost of five short extra files. Security notification emails (password_changed etc.) stay off and are not translated; the production check fails if any is on.
- plan — How do the templates reach the production Supabase project? → "⭐ Recommended: a zero-dependency script that PATCHes only the mailer subject/template fields through the Supabase Management API, with a read-only `--check` default (Recommended)" — repo stays the single source of truth and drift is detectable; rejected `supabase config push` because it pushes the whole `config.toml` (local `site_url = http://127.0.0.1:3000`, `enable_confirmations = false`) and would overwrite production auth settings; rejected dashboard copy-paste as the only path because it cannot be re-checked. A human still runs it (needs a personal access token + project ref).
- plan — How is "the templates are Polish" checked automatically? → "⭐ Recommended: a Vitest test that reads `config.toml` + `supabase/templates/` and pins: every type has a subject and a file, `lang="pl"`, the required Supabase variable is present, and none of Supabase's default English phrases appear (Recommended)" — runs in the existing `npm test` CI step with no new tooling (lessons: CI must not rely on unpinned tools); a wider English-word scan belongs to S-17's scan.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — Phase 1 templates + local wiring + test (agent-verifiable through local Mailpit); Phase 2 production script + human apply/receive step.

NOTE: one exploratory Bash command (reading `vitest.config.*`, `.env.example`, `.gitignore` and `npx supabase --version` together) was denied by the permission classifier during research; it was re-run without `.env.example`/`npx` and the needed facts were obtained. No permission dialog blocked the plan.

FOLLOW-UP: hosted Supabase's built-in SMTP sends only to the project's team member addresses and is heavily rate-limited; real users get no email at all until a custom SMTP is configured. Custom SMTP (and with it a Polish sender name instead of "Supabase Auth") is outside this slice — needs its own decision and a provider account.
FOLLOW-UP: the pages a user lands on after clicking an email link (`/auth/confirm-email`, sign-in) are English today — owned by S-17 (polish-screen-copy).
FOLLOW-UP: production `site_url` / redirect URLs decide where the email links point; the check script prints them, but correcting them is not part of this slice.
FOLLOW-UP: the app has no password-reset page; the recovery email's link lands on `site_url` only. A "forgot password" flow would be a new feature, not translation.

## plan-review (unattended)

- plan-review — F1 (WARNING): `.ts` test imports untyped `scripts/email-templates.mjs` → fails `astro check`/type-checked lint → Fix in plan: add `scripts/email-templates.d.mts` — smallest fix, keeps the shared reader runnable by plain node.
- plan-review — F2 (WARNING): `--check` byte-compares bodies; API may normalise whitespace → permanent false "differs" → Fix in plan: normalise line endings/trim before comparing — safer than loosening to hash-only.
- plan-review — F3 (OBSERVATION): only recovery, magic_link, invite verified locally; confirmation/email_change/reauthentication covered by the unit test only → Accept risk — covered by file/variable test; production receipt step proves one real email.
- plan-review — Triage mode → "Triage findings", all fixes chosen as Recommended/single fix.

## implement (unattended)

- implement — Exec mode for phases → implement in this context (Recommended-equivalent: small slice) — contract forbids waiting; subagent adds no value for ~10 small files.
- implement — Phase 1/2 manual confirmation pause → skipped — contract says do both phases without pausing.
- implement — Commit message → approved as proposed — Recommended option.
- implement — Roadmap S-19 flipped `planning` → `in-progress` in working tree, NOT staged — roadmap.md was already dirty before the run (pre-existing edit by the orchestrator).
- implement — Local Supabase (shared `dozelia` project) was stopped/started once to load the new templates; data kept (backup). Verified in Mailpit: recovery, magic_link (otp) and invite emails arrive with Polish subjects and Polish HTML bodies (`lang="pl"`, "Cześć", link present). confirmation/email_change/reauthentication covered by unit test only (as accepted in plan-review F3).
- implement — Deliberate break (`lang="pl"` → `lang="en"` in recovery.html) made `npm test` fail (1 failed, 24 passed); restored via git checkout.
- implement — Production script verified only against a local mock HTTP server on 127.0.0.1 (via `SUPABASE_API_URL` override, default https://api.supabase.com): `--check` exit 1 on English state, `--apply` PATCHed only the 12 mailer fields, re-check exit 0. No production call, no token used, `emails:check` without env exits 1 naming both variables.
- implement — Added optional `SUPABASE_API_URL` env to the script — needed to test with a mock without touching production; defaults to the real API.
- implement — Gates: `npm run lint` PASS, `npx astro check` 0 errors, `npm test` 109 passed, `npm run build` PASS.

## NEEDS HUMAN CHECK

- 1.7 Polish template renders legibly in a real email client / Mailpit HTML view (http://127.0.0.1:54324) — browser-only, unticked.
- 2.4 `npm run emails:apply` against production (needs SUPABASE_ACCESS_TOKEN + SUPABASE_PROJECT_REF) — unticked, agent must not run.
- 2.5 `npm run emails:check` against production exits 0; record `mailer_autoconfirm` value — unticked.
- 2.6 Real email from the live project received in Polish — unticked.

FOLLOW-UP: `astro check`/lint need `npx astro sync` first in a fresh worktree (lint reports unresolved `astro:env`/`astro:middleware` types until `.astro/` exists).

## impl-review (unattended)

- impl-review — Proceed option → "Triage findings now" — contract requires triage in this run.
- impl-review — F1 (WARNING, LOW): `SUPABASE_API_URL` override could send the account access token to any host → Fix now: honour it only for loopback hosts — triage rule (WARNING + LOW → fix). Verified: `https://example.com` and a malformed URL exit 1 before any request; `http://127.0.0.1` mock still reached.
- impl-review — F2 (WARNING, LOW): production rows 1.7, 2.4–2.6 unverified → Accept as risk — depends on a human with a production Supabase access token and a mail client; this run must never call production.
- impl-review — F3/F4/F5 (OBSERVATION): fetch network error stack trace, unused `main` export, no TOML unescape → Skip — class not in lessons.md or any other slice review.
- impl-review — Gates after fix: `npm run lint` PASS, `npx astro check` 0 errors, `npm test` 109 passed, `npm run build` PASS.
