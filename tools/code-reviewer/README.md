# code-reviewer

Local code-review agent: a git diff in, a structured review (six 1-10 scores, a pass/fail verdict, a markdown
summary) out. Built on AI SDK 7 (`ToolLoopAgent`) with the OpenRouter provider; the contract lives in
`src/review-schema.ts`. Independent package: its own `package.json`, excluded from the app's tsconfig and ESLint.

```bash
cd tools/code-reviewer
npm install
cp .env.example .env              # add OPENROUTER_API_KEY
git diff | npm run review         # review working-tree changes
npm run review                    # review samples/sample-1.diff
npm run typecheck
```

stdout carries the review JSON; stderr carries the model, step count, tokens and the cost OpenRouter reports.

## Publishing to a PR

`npm run publish` posts a review JSON to a pull request: one comment (found by a hidden marker and edited in place),
the `ai-cr:passed` or `ai-cr:failed` label (created if missing), and `ai-cr:review` removed. It reads
`REVIEW_FILE` (the JSON from `npm run review`), `GITHUB_TOKEN`, `GITHUB_REPOSITORY` (`owner/repo`), `PR_NUMBER`,
`HEAD_SHA` and `GITHUB_API_URL` (defaults to `https://api.github.com`). Any unexpected GitHub response fails the run.

## In CI

`.github/workflows/review.yml` runs this package on every pull request to master (opened, pushed to, reopened)
through the composite action in `action.yml` (`uses: ./tools/code-reviewer`). The action installs Node 22 and the
package's dependencies, runs `npm run review` with the PR title, description and diff, reads the verdict, then runs
`npm run publish`. The job log shows the usage and cost line.

- Secret: `OPENROUTER_API_KEY` (Actions secret, a separate OpenRouter key with its own credit limit). The PR
  comment and labels use the workflow's `GITHUB_TOKEN`.
- Diff: `context/**`, `package-lock.json` and this package's lock file are left out. A PR that changes only those
  passes without a model call.
- Labels: `ai-cr:passed` (green) or `ai-cr:failed` (red), created on first use. Adding `ai-cr:review` re-runs the
  review; the run removes that label.
- Check: "AI Code Review" is red on `fail` and on any failure to produce or publish a review. It is advisory:
  branch protection is unavailable on the current GitHub plan, so a red check does not block a merge.
- Pull requests from forks get no secrets, so their review fails visibly.

## Evals

`npm run eval` runs `promptfooconfig.yaml` with promptfoo 0.127.0 (pinned, through `npx`, not a dependency;
telemetry and the update check off): the reviewer's prompt on `z-ai/glm-5.3`, `deepseek/deepseek-v4.1-flash` and
`openai/gpt-5.6-luna` against `evals/fixtures/react19-migration.diff` (three planted flaws). Each review must be
JSON, name all three flaws (graded by `anthropic/claude-sonnet-5.5`) and compute to the `fail` verdict.

- Key: `OPENROUTER_API_KEY` from the environment or this package's `.env` (promptfoo loads `./.env` itself).
- Node: promptfoo needs `^22.22.2 || ^24.15.0 || >=26` and refuses older versions. On another Node run
  `npx -y node@22 "$(command -v npm)" run eval`.
- Cost: six OpenRouter calls per run (three reviews, three grader calls), a few cents, mostly the grader. Cost per
  model shows in the results.
- Results: stored in `~/.promptfoo`, outside the repo; browse them with `npx -y promptfoo@0.127.0 view`.
- Prompt and schema come from the CLI's own exports (`src/eval-prompt.ts`, `evals/response-format.json`); after
  changing `src/review-schema.ts` run `npm run eval:schema` (a unit test fails until you do).
