# AI Code Review in CI — Plan Brief

> Full plan: `context/changes/ci-cd-code-review/plan.md`
> Research: `context/changes/ci-cd-code-review/research.md`

## What & Why

Review on every pull request to master by the `tools/code-reviewer` agent, scored on six criteria that encode
Dozelia's own rules (domain correctness, health-data isolation, visible errors, risk-based tests, conventions,
simplicity). The result is a comment, a label and a pass/fail check, so problems are visible before a human
reviews or merges.

## Starting Point

The agent runs locally (AI SDK 7 `ToolLoopAgent`, OpenRouter, zod schema) on a diff from stdin with six generic
criteria and a model-chosen verdict. Nothing runs it in CI; there is no secret, no label and no branch protection
(403 on the current plan).

## Desired End State

Each PR shows one AI review comment (edited in place on later pushes), exactly one of `ai-cr:passed` /
`ai-cr:failed`, and a check that is red on `fail` or on any failure to produce a review. Adding `ai-cr:review`
re-runs it. The package's typecheck and tests run in the `ci` job.

## Key Decisions Made

| Decision            | Choice                                                                     | Why (1 sentence)                                                                | Source          |
| ------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------- |
| Criteria            | Six Dozelia-specific criteria with 1/10 rubrics                            | Reflect rules this repo already enforces or paid for                            | Requirements    |
| Verdict             | Computed in code: fail if dataIsolation or errorVisibility ≤ 4, or any ≤ 3 | The gate must not depend on the model's own pass/fail                           | Requirements    |
| Action location     | `tools/code-reviewer/action.yml`, run through tsx                          | Action path is the package; moving it to its own repo later is a directory move | Plan            |
| GitHub side effects | Node script over GitHub REST, `fetch` injected for tests                   | Lesson: CI steps call only tools the job installs or pins; testable locally     | Plan            |
| Diff scope          | Exclude `context/**` and lock files                                        | About half the lines in PRs #41 and #38, not judged by the criteria             | Research + Plan |
| PR description      | Included, cut at 4000 characters                                           | Intent helps the review; untrusted text, passed via env and marked as data      | Plan            |
| Comment             | One comment with a hidden marker, edited on re-runs                        | No pile of bot comments on busy PRs                                             | Plan            |
| Empty diff          | `pass` without a model call                                                | Docs-only PRs are neither blocked nor billed                                    | Plan            |
| Key name            | Secret `OPENROUTER_API_KEY`, mapped by the action                          | The agent already reads that name                                               | Plan            |

## Scope

**In scope:** new criteria and verdict rule; PR input (title, body, diff file); publish script (comment,
labels); composite action; `review.yml`; package checks in `ci.yml`; README and one CLAUDE.md line.

**Out of scope:** business/architecture criteria; branch protection; a separate action repository or `dist/`
build; agent tools; promptfoo evals; pinning existing `ci.yml` actions to SHAs.

## Architecture / Approach

`review.yml` (PR event) → checkout → filtered `git diff` to a file → `uses: ./tools/code-reviewer`
(setup-node, `npm ci`, agent → `review.json`, verdict from the rule, publish via REST) → gate step fails the job
unless `verdict == pass`.

## Phases at a Glance

| Phase                  | What it delivers                                       | Key risk                                                        |
| ---------------------- | ------------------------------------------------------ | --------------------------------------------------------------- |
| 1. Agent contract      | Dozelia criteria, rule-based verdict, PR input, tests  | Model returns non-integer or out-of-range scores (fails loudly) |
| 2. GitHub side effects | Publish script with comment upsert and labels, tests   | REST edge cases (pagination, 422/404) differ from the stub      |
| 3. Action and workflow | `action.yml`, `review.yml`, ci.yml checks, real PR run | First real run is on a PR; secret must exist first              |

**Prerequisites:** an OpenRouter key with its own credit limit, added by the owner as the `OPENROUTER_API_KEY`
Actions secret before phase 3's manual checks.
**Estimated effort:** ~1–2 sessions across 3 phases.

## Open Risks & Assumptions

- The gate is advisory until branch protection is available; a red check does not block a merge.
- Prompt injection through the PR description or diff can sway scores; the agent has no tools, so the impact is
  limited to the review result.
- Assumes `GITHUB_TOKEN` events do not trigger new runs (documented GitHub behaviour; observed in phase 3).

## Success Criteria (Summary)

- A flawed PR gets `ai-cr:failed`, a red check and one comment naming the problems.
- A fixed or docs-only PR ends green with `ai-cr:passed`, with the same single comment updated.
- Adding `ai-cr:review` re-runs the review on demand.
