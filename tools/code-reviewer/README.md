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
