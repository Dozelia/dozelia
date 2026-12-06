# promptfoo evals for the code-review agent — Plan Brief

> Full plan: `context/changes/code-review-evals/plan.md`
> Research: `context/changes/code-review-evals/research.md`

## What & Why

A first promptfoo configuration that runs the reviewer's prompt on three OpenRouter models against one hard case,
so prompt or model changes can be judged on evidence instead of a single CI run. An LLM grader checks that the
review names what is broken; a static check confirms the verdict is `fail`.

## Starting Point

`tools/code-reviewer` already exports its system prompt, zod schema (and JSON Schema), prompt builder and verdict
rule. The agent call itself is not importable, and the model returns scores, not a verdict.

## Desired End State

`npm run eval` prints one row (React 16 → 19 migration with three planted flaws) × three model columns, each with
is-json, llm-rubric and verdict-`fail` results and the cost. The prompt comes from the same exports as the CLI, and
a unit test catches drift between the response-format file and the zod schema.

## Key Decisions

| Decision | Choice | Why |
| --- | --- | --- |
| How models are called | Built-in `openrouter:` providers (option A) | Simplest; tests the prompt and schema, not the agent loop |
| Prompt source | `.ts` prompt function over `SYSTEM_PROMPT` + `buildPrompt` | No copy of the prompt to drift |
| Structured output | Generated `evals/response-format.json` + drift test | promptfoo reads only JSON/YAML files |
| Verdict check | Assertion file calling `decideVerdict` | Same rule as CI; is-json and grader see raw output |
| Planted flaws | `defaultProps` on a function component; effect without cleanup and with a missing dependency; fetch error shown as empty list | One React 19 break, one hooks bug, one Dozelia criterion |
| Grader | `anthropic/claude-sonnet-5.5` | Different family from the three reviewed models |
| Test cases | Only the React case | Requested first config; CI regressions noted for later |
| How evals run | Local `npm run eval`, pinned `npx promptfoo@0.127.0` | No install cost for the CI review job; ad hoc like mutation testing |
| Reasoning | `medium` for all three, no default temperature | Same as CI; luna rejects `temperature` |

## Phases

| # | Phase | Delivers | Verified by |
| --- | --- | --- | --- |
| 1 | Offline eval harness | Prompt function, response format + drift test, verdict assertion | typecheck, unit tests, break-checks |
| 2 | Config and first run | Fixture, `promptfooconfig.yaml`, `npm run eval`, README | YAML/path check; one real run recorded in `eval-results.md` |

Prerequisites: `OPENROUTER_API_KEY` in `tools/code-reviewer/.env`; Node ≥ 24.15.0 or `npx -y node@22` (local v24.10.0
is too old). Estimated effort: two short phases; a run costs a few cents.

## Out of Scope

Agent code path in evals, SQL-injection case, CI-regression cases, an eval workflow in CI, prompt changes after the
first results.

## References

- Template: `.claude/config-templates/m5l3-promptfooconfig.yaml.template`
- Previous change: `context/archive/2026-12-06-ci-cd-code-review/`
