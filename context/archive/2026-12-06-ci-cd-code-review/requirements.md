# Requirements: AI code review in CI

## Overall concept

- GHA workflow run for every new pull request to master
- composite action for the review itself so that main workflow is easy to reason about
- the agent is the existing `tools/code-reviewer` package (AI SDK 7 `ToolLoopAgent`, OpenRouter provider);
  its zod schema in `tools/code-reviewer/src/review-schema.ts` stays the single contract

## Input parameters

- pull request title
- pull request description (?? cost tradeoff)
- git diff

## Code Review Criteria

Each criterion is scored on a 1–10 scale, where 1 is the worst outcome and 10 is the best. The criteria encode
this repository's own rules (CLAUDE.md, `context/foundation/lessons.md`, `context/foundation/test-plan.md`).

1. **domainCorrectness** — do the domain rules (cycle day, doses, protein target, meal plan, taper) match the
   PRD, and are dates and numbers handled the project's way?
   - _1_: a rule contradicts the PRD, "today" comes from `new Date()` in UTC instead of `todayInWarsaw`, pl-PL
     formatted values are parsed back, or a SQL check constraint changes without its TS source (or vice versa).
   - _10_: rules match the PRD for the remaining data after every correction, dates use the Warsaw helpers,
     display formatting and parsing are separate, constraint and TS source move together.

2. **dataIsolation** — is every user's health data reachable only by its owner, and is input validated?
   - _1_: a new table without RLS or with a catch-all policy, a query or write without the `user_id` filter,
     unvalidated or unbounded input from a form or API, the service-role client outside account deletion, a share
     link that shows more than the summary or outlives its expiry, or a secret in code.
   - _10_: RLS with granular per-operation, per-role policies; every read and write filtered by owner; zod
     validation with ranges on the server; share-link guardrails kept; no secrets.

3. **errorVisibility** — can a failure ever look like success?
   - _1_: `error` is ignored or not logged, a failed write redirects with `success=`, an update or delete that
     touches 0 rows counts as success, an empty `catch`, or a failed read shows a fake empty state.
   - _10_: every lookup whose null result changes behaviour destructures and logs `error` with its code; failures
     redirect with a code from `ERROR_MESSAGES`; 0 rows is an error; failed reads are shown as failures.

4. **testRiskCoverage** — are the risky paths tested at the cheapest layer that can see the failure?
   - _1_: a rule, policy or error branch changes without a test; expected values are copied from the function's
     output; an assertion was edited to match new behaviour without a requirement change.
   - _10_: unit tests for pure rules with oracles from the PRD, pgTAP for RLS/constraints/cascades, route-handler
     tests for error branches, Playwright only for browser behaviour, as listed in CLAUDE.md "How we test".

5. **conventions** — does the change follow this repo's conventions?
   - _1_: React where static Astro would do, class strings concatenated instead of `cn()`, palette/hex/white/black
     colours instead of tokens (or `warning` used as text or tint), hand-rolled UI instead of `src/components/ui`,
     business logic outside `src/lib/services`, a migration without the `YYYYMMDDHHmmss_` name or without RLS, an
     API route without `prerender = false`, or English user-facing copy.
   - _10_: indistinguishable from the surrounding code and consistent with CLAUDE.md "Key conventions".

6. **simplicity** — is this the smallest clear change that solves the problem?
   - _1_: needless abstraction, unrelated edits mixed in, or code whose intent must be reverse-engineered.
   - _10_: the simplest design that fully solves the problem; comments explain why, not what.

## Verdict

- binding `verdict`: `pass` | `fail`, next to the six scores and a Markdown `summary`
- `fail` when `dataIsolation` or `errorVisibility` is ≤ 4, or any criterion is ≤ 3; otherwise `pass`
- the merge gate reads only `verdict`

## Parked for later

- business alignment (require broader context)
- architectural fit (require broader context)

## Expected side-effects

- PR comment with summary
- labels: `ai-cr:failed` (red) OR `ai-cr:passed` (green)

## Expected behavior

- on-demand retry when label `ai-cr:review` is added

## Known constraints

- branch protection is unavailable on the current GitHub plan (403), so the gate is advisory until the plan is
  upgraded; the failing check is still visible on the PR
- the OpenRouter key goes into GitHub Secrets by hand, as a separate key with its own credit limit
