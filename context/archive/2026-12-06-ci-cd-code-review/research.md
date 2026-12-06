---
date: 2026-12-06T13:58:27+0100
researcher: Claude (agent session)
git_commit: 7ceee61
branch: docs/domain-distillation
repository: Dozelia/dozelia
topic: "What the AI code-review workflow needs from this repo, per requirements.md"
tags: [research, ci, github-actions, code-reviewer, ai-sdk]
status: complete
last_updated: 2026-12-06
last_updated_by: Claude (agent session)
---

# Research: AI code review of every pull request to master in GitHub Actions

**Date**: 2026-12-06T13:58:27+0100
**Researcher**: Claude (agent session)
**Git Commit**: 7ceee61 (the reviewer package and this change folder are uncommitted on this branch)
**Branch**: docs/domain-distillation
**Repository**: Dozelia/dozelia

## Research Question

Based on `context/changes/ci-cd-code-review/requirements.md`: what does the repository already provide, and what
is missing, to run `tools/code-reviewer` as a composite action on every pull request to master, with a PR comment,
`ai-cr:*` labels, a verdict check and on-demand re-runs?

## Summary

- The agent works locally but does not yet meet the CI contract. It reads the diff from stdin or a sample file
  (`tools/code-reviewer/src/index.ts:27-34`), knows nothing about the PR title or body, reads the key from
  `OPENROUTER_API_KEY` (`src/index.ts:63`), and scores the six generic criteria, not the six from
  `requirements.md` (`src/review-schema.ts:17-60`). The verdict is the model's choice; requirements.md asks for a
  fixed rule (fail when `dataIsolation` or `errorVisibility` ≤ 4, or any score ≤ 3).
- There is no `dist/`; the package runs TypeScript through `tsx` (`tools/code-reviewer/package.json`, script
  `review`). The action template expects `<action dir>/dist/review.js`
  (`.claude/config-templates/m5l3-action.yml.template:5`).
- GitHub side, observed on 2026-12-06: the repository is private (`gh repo view`), the only Actions secrets are
  `SUPABASE_URL` and `SUPABASE_KEY` (`gh secret list`), no `ai-cr` label exists (`gh label list`, 0 matches),
  default workflow token permissions are `read` (`gh api …/actions/permissions/workflow`), and branch protection
  answers 403 "Upgrade to GitHub Pro" (`gh api …/branches/master/protection`). The gate can only be advisory.
- The two action SHAs pinned in the review template resolve to the tags named next to them:
  `actions/checkout` v7.0.1 = `3d3c42e5…`, `actions/setup-node` v7.1.0 = `949feb24…` (`gh api` on the tag refs).
- The template's comment-and-label step calls `gh`, which only the runner image provides. That conflicts with the
  lesson "Make CI steps install or pin every tool they call" (`context/foundation/lessons.md:26-31`).

## Detailed Findings

### Existing CI conventions

- `.github/workflows/ci.yml:1-7`: one workflow, `push` and `pull_request` to master, jobs `ci` and `smoke`.
- `.github/workflows/ci.yml:13-17,32-36`: actions referenced by moving tags (`actions/checkout@v4`,
  `actions/setup-node@v4`), Node 22 with npm cache. The review template pins by SHA instead; the two styles would
  coexist unless the plan aligns them (out of scope per requirements.md).
- `.nvmrc` holds `22.14.0`; the reviewer package declares `engines.node >=22`. AI SDK 7 needs Node 22+ (lesson
  text in the package README); `ci.yml` uses major 22, compatible.
- `context/foundation/lessons.md:26-31`: every CI step must call only tools the job installs or pins. In the
  templates, `gh` (comment and labels) and `git` (diff) come from the runner image. `git` is also what
  `actions/checkout` uses, so the existing jobs already depend on it; `gh` is new.

### The reviewer package (`tools/code-reviewer`)

- Input: piped stdin, else `samples/<name>.diff` (`src/index.ts:27-34`). The action template passes the diff as a
  file path in `DIFF_FILE` and the PR text in `PR_TITLE` / `PR_BODY`
  (`m5l3-action.yml.template:47-53`); none of these are read today.
- Key: `OPENROUTER_API_KEY` is required (`src/index.ts:63-66`); the template exports `LLM_PROVIDER_API_KEY`
  (`m5l3-action.yml.template:49`). One of the two names has to change, or the action maps one to the other.
- Model and effort: `REVIEW_MODEL` (default `z-ai/glm-5.3`, `src/index.ts:13`) and `REVIEW_REASONING_EFFORT`
  (default `medium`, `src/index.ts:18`). The template's `model` input already maps to `REVIEW_MODEL`.
- Output: review JSON on stdout (`src/index.ts:69`), usage and cost on stderr (`src/index.ts:55-58`). The action
  redirects stdout to a file and reads `verdict` from it (`m5l3-action.yml.template:54-58`); stderr stays in the
  job log, which gives the cost per run in the logs for free.
- Schema: six fields `implementationCorrectness … securitySafety`, `verdict`, `summary`
  (`src/review-schema.ts:17-68`). requirements.md renames and redefines all six criteria
  (`domainCorrectness`, `dataIsolation`, `errorVisibility`, `testRiskCoverage`, `conventions`, `simplicity`).
- Dependencies: `ai` 7.1.1, `@openrouter/ai-sdk-provider` 3.1.0, `zod`, `dotenv`; dev `tsx`, `typescript`,
  `@types/node` (`tools/code-reviewer/package.json`). A `package-lock.json` exists in the package, so
  `npm ci --prefix tools/code-reviewer` works in CI; `tsx` is a devDependency and is installed by `npm ci`.
- The package is excluded from the app's `tsconfig.json` (`exclude: … "tools"`) and ESLint
  (`eslint.config.js:89`), so the existing `ci` job does not type-check or lint it.

### Where the action lives

- The template assumes `.github/actions/ai-reviewer/action.yml` plus a built `dist/review.js` next to it
  (`m5l3-action.yml.template:3-5`). With the code in `tools/code-reviewer`, the action either lives in
  `.github/actions/ai-reviewer/` and runs code from `$GITHUB_WORKSPACE/tools/code-reviewer` (depends on the
  consumer checkout), or `action.yml` sits in `tools/code-reviewer/` itself (`uses: ./tools/code-reviewer`), so
  `$GITHUB_ACTION_PATH` is the package and extracting it to its own repository later is a move, not a rewrite.
  Inference; no prior decision on this in `context/`.

### Diff size

- Merged PRs, observed with `gh pr view --json files`: #41 had +2769/-96 lines; by top-level path, `context/`
  1383, `package-lock.json` 418, `.dependency-cruiser.cjs` 410, `src/` 646. #38 had `context/` 621 of 1138
  changed lines. In these two PRs about half the diff is planning documents and lock files, which the six criteria
  do not judge. A pathspec exclusion (`':(exclude)context/**' ':(exclude)package-lock.json'`, also
  `tools/code-reviewer/package-lock.json`) would cut input and noise; whether to exclude is a plan decision.
- Cost scale: measured locally on a 30-line sample, one run at `medium` effort cost $0.0008–0.0012 with 232–252
  output tokens (session runs on 2026-12-06). A 3k-line diff raises input tokens roughly 50–100×; at the listed
  `z-ai/glm-5.3` input price ($0.0000000697 per token, OpenRouter models endpoint on 2026-12-06) that is still
  under one cent per run. Estimate, not measured.

### Workflow behaviour the template already covers

- Re-run on demand: `types: [opened, synchronize, reopened, labeled]` plus a job `if` that lets only the
  `ai-cr:review` label through (`m5l3-review.yml.template:9-12,25`). Labels added by the job itself use
  `GITHUB_TOKEN`, and GitHub does not start new workflow runs for events created by `GITHUB_TOKEN`, so the
  pass/fail labels cannot loop the workflow (GitHub Actions documented behaviour; not verified here).
- Untrusted PR text and diff reach the agent through `env`, never interpolated into a script
  (`m5l3-action.yml.template:46-53`).
- Permissions: `contents: read`, `pull-requests: write`, `issues: write` (`m5l3-review.yml.template:14-17`);
  needed because the repository default is `read`.
- Failure path: if the agent step fails, `verdict` is empty, the comment step is skipped by its `if`, and the gate
  step fails with "AI review verdict: missing" (`m5l3-review.yml.template:52,63-67`). A failed review is never a
  pass on this path.

## Code References

- `tools/code-reviewer/src/index.ts:13-24` — model and reasoning-effort configuration
- `tools/code-reviewer/src/index.ts:27-34` — diff input (stdin, else sample file)
- `tools/code-reviewer/src/index.ts:43-49` — `ToolLoopAgent` with `Output.object(REVIEW_SCHEMA)`, 2 steps
- `tools/code-reviewer/src/index.ts:63-69` — key check and JSON output
- `tools/code-reviewer/src/review-schema.ts:5-15,17-68` — system prompt and schema to replace
- `.github/workflows/ci.yml:1-36` — existing CI triggers, tags, Node version
- `context/foundation/lessons.md:26-31` — pin every tool a CI step calls
- `.claude/config-templates/m5l3-review.yml.template`, `m5l3-action.yml.template` — starting templates

## Architecture Insights

- The schema is the contract between the agent, the action (reads `verdict`) and the workflow (comment uses
  `summary`). Renaming criteria touches only the agent and anything that reads scores; the template workflow reads
  only `verdict` and `summary`.
- A deterministic verdict rule can be applied in code after the model returns, so the gate does not depend on the
  model's own pass/fail. Whether the model still proposes a verdict (and the code overrides it) or the field is
  computed only is a plan decision.

## Historical Context (from prior changes)

- `context/foundation/test-plan.md` §3 and §5: the merge gate is advisory because branch protection is not
  available on the current plan; "the rule is not to merge a PR with a red check". The AI review check inherits
  that status.
- No change under `context/changes/` or `context/archive/` mentions an AI reviewer, `ai-cr` labels or a composite
  action (case-insensitive grep over both folders for `ai-cr`, `code-reviewer` and `composite action` on 2026-12-06, excluding this change).

## Related Research

Not applicable.

## Open Questions

1. Action location: `.github/actions/ai-reviewer/` (template) or `tools/code-reviewer/action.yml`.
2. Run TypeScript through `tsx` after `npm ci`, or add a build step that emits `dist/review.js` (needed only once
   the action moves to its own repository).
3. Key name: rename to `LLM_PROVIDER_API_KEY` in the agent, or map the action input to `OPENROUTER_API_KEY`.
4. PR comment and labels: `gh` from the runner image (template) versus a pinned tool or a Node script calling the
   GitHub REST API, per the lesson on pinned CI tools.
5. Verdict: model-proposed and overridden by the rule, or computed only.
6. Diff scope: exclude `context/**` and lock files, or send the full diff.
7. Comment style: one comment per run (template) or one comment updated in place on re-runs.
8. The OpenRouter secret must be created by the repository owner; its name follows question 3.
