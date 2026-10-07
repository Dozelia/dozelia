<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Polish auth emails

- **Plan**: context/changes/polish-auth-emails/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-10-06
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Plan adherence: all planned files exist and match their contracts — six `lang="pl"` templates with the required variable, six active `[auth.email.template.*]` blocks with the planned subjects (notification sample left commented), the shared zero-dependency reader plus `.d.mts`, the Vitest pin, the check/apply script (GET, field-presence guard, PATCH of only the 12 mailer fields, re-check, notification guard, normalised compare), both npm scripts, and the CLAUDE.md/README notes. The only addition is the `SUPABASE_API_URL` override, recorded in decisions.md (see F1).

Automated checks re-run in this review: `npm run lint` PASS, `npm test` 109 passed, `npm run emails:check` without env exits 1 naming both variables (no stack trace).

## Findings

### F1 — `SUPABASE_API_URL` override sends the account access token to any host

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/push-email-templates.mjs:8
- **Detail**: The unplanned override (added for mock testing) is honoured for any URL. `SUPABASE_ACCESS_TOKEN` is an account-wide personal access token, and `SUPABASE_API_URL` is a name a developer may already have set for something else (e.g. a project URL), so running `emails:check` would send the token as a Bearer header to that host.
- **Fix**: Honour the override only when it points at a loopback host (127.0.0.1 / localhost / ::1); otherwise exit non-zero with a clear message.
- **Decision**: FIXED — override now restricted to loopback hosts; anything else exits 1 before any request.

### F2 — Production rows 1.7, 2.4–2.6 unverified; the slice outcome is not yet proven

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/polish-auth-emails/plan.md (Progress)
- **Detail**: The roadmap outcome is "applied to the production Supabase project". Apply, production check and a real Polish email need a human with a Supabase access token; 1.7 needs a mail client view. All four are correctly left unticked and listed under NEEDS HUMAN CHECK.
- **Fix**: A human runs `npm run emails:apply`, `npm run emails:check`, records `mailer_autoconfirm`, triggers one real email, and ticks the rows.
- **Decision**: ACCEPTED — depends on an external human action with a production token, which this run must not perform (justification in decisions.md).

### F3 — Network failure in `fetch` surfaces as an unhandled rejection

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/push-email-templates.mjs:23
- **Detail**: HTTP errors go through `fail()`, but a DNS/offline error from `fetch` throws and prints a stack trace. Exit is still non-zero, so nothing is applied wrongly.
- **Fix**: Wrap `fetch` in try/catch and route to `fail()`.
- **Decision**: SKIPPED — observation, class not in lessons.md or other reviews.

### F4 — `main` is exported but the module runs itself on import

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: scripts/push-email-templates.mjs:49,80
- **Detail**: The export is unused and importing the module would immediately execute it (including `process.exit`).
- **Fix**: Drop the `export` keyword.
- **Decision**: SKIPPED — observation, class not in lessons.md or other reviews.

### F5 — TOML reader does not unescape quoted strings

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/email-templates.mjs:31
- **Detail**: A subject containing `\"` would be sent to production with the backslash. No current subject contains an escape.
- **Fix**: Unescape `\\` and `\"` in the matched value.
- **Decision**: SKIPPED — observation, class not in lessons.md or other reviews.
