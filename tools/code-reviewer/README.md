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
