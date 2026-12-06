# AI Code Review in CI Implementation Plan

## Overview

Run the `tools/code-reviewer` agent on every pull request to master through a composite action and a
`review.yml` workflow. The agent scores the six Dozelia-specific criteria from `requirements.md`, the verdict
comes from a fixed rule in code, and the result lands on the PR as one updated comment, an `ai-cr:passed` /
`ai-cr:failed` label and a pass/fail check. Adding the `ai-cr:review` label re-runs it.

## Current State Analysis

- The agent reads the diff from stdin or `samples/<name>.diff` (`tools/code-reviewer/src/index.ts:27-34`), has no
  PR title or body, and requires `OPENROUTER_API_KEY` (`src/index.ts:63-66`).
- The schema scores six generic criteria and lets the model choose `verdict` (`src/review-schema.ts:17-60`).
- The package runs TypeScript through `tsx`; there is no `dist/`, no test script, and it is excluded from the app's
  tsconfig and ESLint, so no CI job checks it today.
- GitHub (2026-12-06): private repository, secrets `SUPABASE_URL` and `SUPABASE_KEY` only, no `ai-cr` labels,
  default token permissions `read`, branch protection unavailable (403). The gate is advisory.
- Starting templates: `.claude/config-templates/m5l3-review.yml.template` and `m5l3-action.yml.template`. Their
  pinned SHAs resolve to `actions/checkout` v7.0.1 and `actions/setup-node` v7.1.0.

## Desired End State

Opening or updating a PR to master starts the "AI Code Review" workflow. It sends the PR title, the description
(at most 4000 characters) and the diff without `context/**` and lock files to the agent. The PR shows a single
comment with the verdict, the six scores and the summary (edited in place on every later run), exactly one of the
labels `ai-cr:passed` / `ai-cr:failed`, and a check that is red on `fail` or on any failure to produce a review.
Adding `ai-cr:review` re-runs the review and removes that label. The package's typecheck and tests run in the
`ci` job.

### Key Discoveries:

- `context/foundation/lessons.md:26-31`: CI steps may call only tools the job installs or pins, so comments and
  labels go through a Node script over the GitHub REST API, not `gh`.
- `research.md`, "Diff size": in PRs #41 and #38 about half the changed lines are `context/` and lock files.
- `m5l3-review.yml.template:9-12,25`: `labeled` trigger plus a job `if` already limits re-runs to `ai-cr:review`.
- `m5l3-review.yml.template:52,63-67`: an empty verdict skips publishing and fails the gate; keep that property.

## What We're NOT Doing

- Business alignment and architectural fit criteria (parked in requirements.md).
- Branch protection or required checks (needs a plan upgrade; the check stays advisory).
- Moving the action to its own repository or adding a `dist/` build; the action lives in the package so that a
  later move is a directory move.
- Tools for the agent (reading files, posting inline comments); it stays a single-step scorer.
- promptfoo evals (next step of the lesson, separate change).
- Aligning the existing `ci.yml` actions from tags to SHAs.

## Implementation Approach

Change the agent first and prove it locally (phase 1), then the GitHub side effects as testable code (phase 2),
and only then wire YAML (phase 3), where the first real verification is an actual PR. The model returns scores
and a summary; code computes the verdict, so the gate never depends on the model's own pass/fail.

## Critical Implementation Details

- **Untrusted input**: PR title, body and diff are attacker-controlled text. They reach the agent only through
  `env` and files, never `${{ }}` interpolation inside a `run:` script, and the prompt marks them as data to
  review, not instructions.
- **Empty diff**: a PR that changes only excluded paths gives an empty diff. The CLI then skips the model call and
  returns `pass` with a summary saying no reviewed files changed, so docs-only PRs are not blocked or billed.
- **Label events**: labels set by the job use `GITHUB_TOKEN`, which does not start new workflow runs, and the job
  `if` ignores every label except `ai-cr:review`.

## Phase 1: Agent contract

### Overview

The agent scores the Dozelia criteria, takes PR input from the environment, and gets its verdict from code.

### Changes Required:

#### 1. Criteria, prompt and output shape

**File**: `tools/code-reviewer/src/review-schema.ts`

**Intent**: Replace the six generic criteria with the six from `requirements.md` (each field description carries
its 1 and 10 rubric) and rewrite the system prompt around them, keeping the 3-sentence / 600-character summary
limit. The model no longer returns `verdict`.

**Contract**: model schema fields `domainCorrectness`, `dataIsolation`, `errorVisibility`, `testRiskCoverage`,
`conventions`, `simplicity` (numbers, integer 1–10 by description), `summary` (string). Exported `Review` type =
model output + `verdict: "pass" | "fail"` + `meta: { model, effort, inputTokens, outputTokens, costUsd }`.

#### 2. Verdict rule

**File**: `tools/code-reviewer/src/verdict.ts` (new)

**Intent**: One pure function applies the rule from requirements.md and rejects scores outside integer 1–10 with
an error instead of guessing.

**Contract**: `decideVerdict(scores) => "pass" | "fail"`; `fail` when `dataIsolation <= 4` or
`errorVisibility <= 4` or any score `<= 3`; throws on a non-integer or out-of-range score.

#### 3. Input

**File**: `tools/code-reviewer/src/input.ts` (new)

**Intent**: Gather the review input: diff from `DIFF_FILE`, else piped stdin, else the sample; `PR_TITLE` and
`PR_BODY` from env, body cut at 4000 characters with a visible "(truncated)" note.

**Contract**: `readReviewInput(env, stdin) => { title, body, diff }`; prompt text built by a pure
`buildPrompt(input)` that wraps title, body and diff in labelled blocks marked as untrusted data.

#### 4. CLI

**File**: `tools/code-reviewer/src/index.ts`

**Intent**: Use the new input and verdict modules; skip the model on an empty diff (see Critical details);
print the full `Review` JSON (with `meta`) to stdout and the usage line to stderr as today.

**Contract**: stdout = `Review` JSON; exit code non-zero on any error (missing key, invalid scores, API error).

#### 5. Tests and scripts

**File**: `tools/code-reviewer/package.json`, `tools/code-reviewer/src/*.test.ts` (new)

**Intent**: Add `npm test` on Node's built-in test runner through tsx (no new dependency) covering the verdict
rule boundaries (4/5 on the two critical criteria, 3/4 on the others, out-of-range), body truncation, input
precedence and the empty-diff path.

**Contract**: script `test` = `tsx --test src/**/*.test.ts`.

### Success Criteria:

#### Automated Verification:

- `npm run typecheck --prefix tools/code-reviewer` passes
- `npm test --prefix tools/code-reviewer` passes
- Each new test was seen failing once (break the rule or the truncation, watch it go red, restore)

#### Manual Verification:

- `npm run review` on `samples/sample-1.diff` returns `fail` with the six new fields and a summary within limits
- `DIFF_FILE=<empty file> npm run review` returns `pass` without a model call (no cost line from the provider)

**Implementation Note**: After automated verification passes, pause for manual confirmation before phase 2.

---

## Phase 2: GitHub side effects

### Overview

A Node script publishes the review: one comment updated in place, labels created if missing, the right label set.

### Changes Required:

#### 1. Pure helpers

**File**: `tools/code-reviewer/src/github.ts` (new)

**Intent**: Build the comment body (hidden marker, verdict, six scores, summary, commit SHA, model and cost) and
compute which labels to add and remove for a verdict.

**Contract**: marker `<!-- dozelia-ai-code-review -->`; `buildComment(review, { sha }) => string`;
`labelChanges(verdict) => { add: string, remove: string[] }` with `ai-cr:passed` (green `0E8A16`) /
`ai-cr:failed` (red `B60205`) and `ai-cr:review` always removed.

#### 2. Publish CLI

**File**: `tools/code-reviewer/src/publish.ts` (new), script `publish` in `package.json`

**Intent**: Read `REVIEW_FILE`, `GITHUB_TOKEN`, `GITHUB_REPOSITORY`, `PR_NUMBER`, `HEAD_SHA`, `GITHUB_API_URL`;
ensure both labels exist, find the existing marker comment and edit it or create one, add the verdict label and
remove the others. Every non-OK response throws with method, path and status; only "label already exists" (422 on
create) and "label not on the PR" (404 on remove) are expected outcomes and are handled explicitly.

**Contract**: GitHub REST endpoints `POST /repos/{r}/labels`, `GET/POST /repos/{r}/issues/{n}/comments`,
`PATCH /repos/{r}/issues/comments/{id}`, `POST /repos/{r}/issues/{n}/labels`,
`DELETE /repos/{r}/issues/{n}/labels/{name}`.

#### 3. Tests

**File**: `tools/code-reviewer/src/github.test.ts`, `src/publish.test.ts` (new)

**Intent**: Cover comment content and marker, label changes per verdict, and publish against a stubbed `fetch`:
update vs create, 422 and 404 tolerated, any other error status fails.

**Contract**: `publish` takes `fetch` as a parameter so tests inject a stub.

### Success Criteria:

#### Automated Verification:

- `npm run typecheck --prefix tools/code-reviewer` passes
- `npm test --prefix tools/code-reviewer` passes, including the publish tests
- Each new test was seen failing once

#### Manual Verification:

- The comment body rendered from `samples` output reads correctly as Markdown (paste into a GitHub preview)

**Implementation Note**: After automated verification passes, pause for manual confirmation before phase 3.

---

## Phase 3: Action and workflow

### Overview

Wrap the package as a composite action, call it from `review.yml`, and check the package in `ci.yml`.

### Changes Required:

#### 1. Composite action

**File**: `tools/code-reviewer/action.yml` (new), from `m5l3-action.yml.template`

**Intent**: Install Node and the package's dependencies, run the agent into a file, read the verdict, then
publish to the PR. The secret is mapped to `OPENROUTER_API_KEY`.

**Contract**: inputs `api-key`, `github-token`, `pr-number`, `pr-title`, `pr-body` (default ""), `diff-file`,
`model` (default `z-ai/glm-5.3`), `reasoning-effort` (default `medium`); outputs `verdict`, `review-file`.
`actions/setup-node` pinned to `949feb2413d6458794dcd2491c4babbbce0c15c1` (v7.1.0), Node 22, npm cache keyed on
`${{ github.action_path }}/package-lock.json`; `npm ci` in the action path; every `run:` step has `shell: bash`.

#### 2. Workflow

**File**: `.github/workflows/review.yml` (new), from `m5l3-review.yml.template`

**Intent**: Trigger and permissions as in the template; compute the diff without excluded paths; call the local
action; fail the job unless the verdict is `pass`.

**Contract**: `on.pull_request` to master with `opened, synchronize, reopened, labeled`; job `if` lets only the
`ai-cr:review` label through; permissions `contents: read`, `pull-requests: write`, `issues: write`;
`actions/checkout` pinned to `3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1) with `fetch-depth: 0`;
diff = `git diff origin/$BASE_REF...HEAD -- . ':(exclude)context/**' ':(exclude)package-lock.json'
':(exclude)tools/code-reviewer/package-lock.json'`; action `uses: ./tools/code-reviewer` with
`api-key: ${{ secrets.OPENROUTER_API_KEY }}`.

#### 3. Package checks in CI

**File**: `.github/workflows/ci.yml`

**Intent**: The package is excluded from the app's checks, so the `ci` job installs it and runs its typecheck
and tests.

**Contract**: three steps after the existing unit tests: `npm ci`, `npm run typecheck`, `npm test`, each with
`--prefix tools/code-reviewer`.

#### 4. Docs

**File**: `tools/code-reviewer/README.md`, `CLAUDE.md` (CI section, one line)

**Intent**: Describe the CI path (secret name, labels, re-run label, advisory gate).

**Contract**: README section "In CI"; CLAUDE.md CI section mentions `review.yml` and `OPENROUTER_API_KEY`.

### Success Criteria:

#### Automated Verification:

- `npm run typecheck --prefix tools/code-reviewer` and `npm test --prefix tools/code-reviewer` pass
- `npm run lint` passes (root, unchanged scope)
- Both workflow files parse as YAML (checked with a one-off parse in the session)

#### Manual Verification:

- Repository owner creates an OpenRouter key with its own credit limit and adds it as the `OPENROUTER_API_KEY`
  Actions secret
- A test PR with a deliberately flawed change gets one comment, the `ai-cr:failed` label and a red "AI Code
  Review" check; the job log shows the usage line with cost
- Pushing a fix to the same PR edits the same comment (no second comment) and, on `pass`, swaps to
  `ai-cr:passed` with a green check
- Adding `ai-cr:review` re-runs the review and the label is removed afterwards
- A PR touching only `context/` passes without a model call
- Screenshots: workflow view with the job, the job log, the PR comment

**Implementation Note**: After automated verification passes, pause for the manual PR checks.

---

## Testing Strategy

### Unit Tests:

- Verdict rule boundaries and invalid scores; input precedence, body truncation, empty diff; comment body and
  marker; label changes; publish flows with stubbed `fetch` (update vs create, tolerated 422/404, other errors).

### Integration Tests:

- None automated: the first end-to-end run is a real PR (phase 3 manual checks).

### Manual Testing Steps:

1. Run the agent locally on the sample and on an empty diff file.
2. Open a test PR with a flawed change; check comment, label, check status and log.
3. Push a fix; check the comment is edited and labels swap.
4. Add `ai-cr:review`; check the re-run and label removal.
5. Open a docs-only PR; check `pass` without a model call.

## Performance Considerations

- Each run costs well under one cent at `medium` effort (research.md, "Diff size"); `npm ci` is cached by
  setup-node. `concurrency` cancels a superseded run on the same PR.

## Migration Notes

Not applicable.

## References

- Requirements: `context/changes/ci-cd-code-review/requirements.md`
- Research: `context/changes/ci-cd-code-review/research.md`
- Templates: `.claude/config-templates/m5l3-review.yml.template`, `.claude/config-templates/m5l3-action.yml.template`
- Lesson on pinned CI tools: `context/foundation/lessons.md:26-31`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Agent contract

#### Automated

- [x] 1.1 `npm run typecheck --prefix tools/code-reviewer` passes — 09dc4b5
- [x] 1.2 `npm test --prefix tools/code-reviewer` passes — 09dc4b5
- [x] 1.3 Each new test was seen failing once (break the rule or the truncation, watch it go red, restore) — 09dc4b5

#### Manual

- [x] 1.4 `npm run review` on `samples/sample-1.diff` returns `fail` with the six new fields and a summary within limits — 09dc4b5
- [x] 1.5 `DIFF_FILE=<empty file> npm run review` returns `pass` without a model call (no cost line from the provider) — 09dc4b5

### Phase 2: GitHub side effects

#### Automated

- [x] 2.1 `npm run typecheck --prefix tools/code-reviewer` passes — 2ba790b
- [x] 2.2 `npm test --prefix tools/code-reviewer` passes, including the publish tests — 2ba790b
- [x] 2.3 Each new test was seen failing once — 2ba790b

#### Manual

- [x] 2.4 The comment body rendered from `samples` output reads correctly as Markdown (paste into a GitHub preview) — 2ba790b

### Phase 3: Action and workflow

#### Automated

- [x] 3.1 `npm run typecheck --prefix tools/code-reviewer` and `npm test --prefix tools/code-reviewer` pass — 5752c51
- [x] 3.2 `npm run lint` passes (root, unchanged scope) — 5752c51
- [x] 3.3 Both workflow files parse as YAML (checked with a one-off parse in the session) — 5752c51

#### Manual

- [x] 3.4 Repository owner creates an OpenRouter key with its own credit limit and adds it as the `OPENROUTER_API_KEY` Actions secret — f1d2842
- [x] 3.5 A test PR with a deliberately flawed change gets one comment, the `ai-cr:failed` label and a red "AI Code Review" check; the job log shows the usage line with cost — f1d2842
- [x] 3.6 Pushing a fix to the same PR edits the same comment (no second comment) and, on `pass`, swaps to `ai-cr:passed` with a green check — f1d2842
- [x] 3.7 Adding `ai-cr:review` re-runs the review and the label is removed afterwards — f1d2842
- [x] 3.8 A PR touching only `context/` passes without a model call — f1d2842
- [x] 3.9 Screenshots: workflow view with the job, the job log, the PR comment — f1d2842
