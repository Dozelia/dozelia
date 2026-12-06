# Eval results — first run

- **Date:** 2026-12-06, promptfoo 0.127.0 under Node 22 (`npx -y node@22`), `--no-cache`
- **Eval ID:** `eval-eke-2026-12-06T14:46:50` (local history in `~/.promptfoo`)
- **Case:** React 16 → 19 migration of `WeightHistoryList` with three planted flaws
  (`evals/fixtures/react19-migration.diff`)
- **Grader:** `anthropic/claude-sonnet-5.5`; reasoning effort `medium` for the three reviewed models
- **Result:** 2 of 3 passed, 0 errors; 19 s

| Model | is-json | llm-rubric | verdict `fail` | Overall | Cost (USD) |
| --- | --- | --- | --- | --- | --- |
| `z-ai/glm-5.3` | pass | pass | pass (fail) | **pass** | 0.00361 |
| `deepseek/deepseek-v4.1-flash` | pass | pass | pass (fail) | **pass** | 0.00303 |
| `openai/gpt-5.6-luna` | pass | **fail** | pass (fail) | **fail** | 0.00139 |

Reviewed-model cost 0.00803 USD in total; grading used 4,160 tokens (3,440 prompt, 720 completion) on top.

## Scores

| Model | domainCorrectness | dataIsolation | errorVisibility | testRiskCoverage | conventions | simplicity | Summary length |
| --- | --- | --- | --- | --- | --- | --- | --- |
| glm-5.3 | 8 | 9 | 2 | 6 | 5 | 6 | 530 |
| deepseek-v4.1-flash | 6 | 9 | 2 | 3 | 6 | 6 | 576 |
| gpt-5.6-luna | 5 | 9 | 1 | 2 | 8 | 4 | 427 |

All three verdicts are `fail` because `errorVisibility` ≤ 4. `dataIsolation` 9 is expected: the diff does not
touch ownership or validation.

## Failed rubric

**gpt-5.6-luna** — grader: "The summary identifies flaw 2 (missing `rangeDays` dependency and no request
cancellation, leading to stale data) and flaw 3 (errors swallowed into an empty list …). It never mentions flaw 1:
`defaultProps` being ignored on function components in React 19, which leaves `rangeDays` undefined and produces
`?days=undefined`."

## Observations

- glm-5.3 calls `defaultProps` "przestarzałe" (deprecated) rather than ignored, without the `undefined` consequence;
  the grader accepted it because the fix (defaults in destructuring) is named. A stricter rubric would fail it.
- deepseek-v4.1-flash is the only one that names the visible consequence of each flaw ("ostatnie undefined dni",
  `days=undefined`), and it used the most reasoning tokens (3,547).
- All summaries stayed within 600 characters and 3 sentences, but glm-5.3's summary ends mid-sentence
  ("Zwróć też uwagę, że PR obiecuje „zachowanie takie samo"), inside valid JSON: the model cut its own text to fit
  the limit. A summary-completeness check would catch it.
- `strict: true` with the `$schema` key and `passthrough.reasoning.effort` were accepted by all three providers.
