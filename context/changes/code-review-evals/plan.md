# promptfoo evals for the code-review agent — Implementation Plan

## Overview

A first promptfoo configuration in `tools/code-reviewer`: the reviewer's own system prompt and user prompt run on
three OpenRouter models (`z-ai/glm-5.3`, `deepseek/deepseek-v4.1-flash`, `openai/gpt-5.6-luna`) against one diff
that migrates a Dozelia React island from React 16 to React 19 with three planted flaws. Each review must be valid
JSON, an LLM grader (`anthropic/claude-sonnet-5.5`) checks that all three flaws are named, and a static JavaScript
assertion checks that the verdict computed from the scores is `fail`.

## Current State Analysis

- The contract is reusable: `SYSTEM_PROMPT` (`src/review-schema.ts:5`), `MODEL_OUTPUT_SCHEMA` (`:42`),
  `MODEL_OUTPUT_JSON_SCHEMA` (`:120`), `buildPrompt` (`src/input.ts:47`), `decideVerdict` (`src/verdict.ts:9`).
- The agent call is not importable (`src/index.ts:45` private `review()`, CLI side effects at `:75`, `:88`). Option
  A was chosen after research, so the agent code path is not used by the evals.
- The model returns six scores and a summary, no verdict; the verdict is computed in code.
- promptfoo 0.127.0: built-in `openrouter:<model>` providers (extend the OpenAI chat provider), `response_format`
  only inline or as a `file://` JSON/YAML file, `.ts` prompt functions and assertion files loaded through tsx,
  `engines.node` `^22.22.2 || ^24.15.0 || >=26`. Local Node is v24.10.0. Details in `research.md`.
- `tools/code-reviewer/action.yml` runs `npm ci` in this package on every PR, so any new dependency slows the CI
  review job.

## Desired End State

`npm run eval` in `tools/code-reviewer` (with `OPENROUTER_API_KEY` set) prints a promptfoo table with one row (the
React 16 → 19 case) and three columns (the three models). Each cell shows the result of three assertions: is-json,
llm-rubric and verdict `fail`. Cost per model is visible in the results. The prompt sent to the models is built from
the same exports the CLI uses, and a unit test fails if the response-format file drifts from the zod schema.

### Key Discoveries:

- `MODEL_OUTPUT_JSON_SCHEMA` is draft-07 output of `z.toJSONSchema`; the response-format file wraps it as
  `{ type: "json_schema", json_schema: { name, strict, schema } }` (promptfoo OpenAI provider docs).
- A prompt function's returned messages array is JSON-stringified and parsed back as chat messages by built-in chat
  providers (promptfoo code).
- A `file://…ts:fn` javascript assertion keeps the output's type and may return a `GradingResult` (docs + code).
- The OpenAI base provider sends `temperature: 0.1` unless `omitDefaults: true`; `gpt-5.6-luna` and
  `claude-sonnet-5.5` do not list `temperature` on OpenRouter.

## What We're NOT Doing

- Running the agent code path (`ToolLoopAgent`, `Output.object`) in evals; extracting `review()` from `index.ts`.
- The template's SQL-injection case (its `securitySafety` score does not exist here).
- Cases for the three regressions seen in CI runs (lenient `dataIsolation` on removed zod, summary over 3 sentences /
  600 characters, false alarm on the excluded lock file). Noted for a later change.
- A CI workflow for evals; adding promptfoo to `package.json` dependencies.
- Changing the system prompt or schema based on the first results.

## Implementation Approach

Phase 1 builds everything that can be verified without a model call: a prompt function over the existing exports,
a generated response-format file guarded by a drift test, and a verdict assertion over `decideVerdict`. Phase 2
adds the fixture, the promptfoo config and the npm script, then runs the eval once with a real key.

promptfoo runs through `npx -y promptfoo@0.127.0` (pinned) instead of a devDependency, so the CI review job keeps its
current install. The verdict check lives in an assertion file, not in a test-level transform, so is-json and the
grader see the raw model output.

## Critical Implementation Details

- **TS loading:** promptfoo resolves `file://` `.ts` files with tsx; run it from `tools/code-reviewer` so the
  package's `tsconfig.json` and `node_modules` (zod) are found. That `.ts` prompt and assertion files import local
  `.ts` modules was read from promptfoo's code, not run; if it fails, that is a structural mismatch, not a reason to
  copy the prompt into a text file.
- **Node version:** promptfoo refuses Node below 22.22.2 / 24.15.0. On the local v24.10.0 the run goes through
  `npx -y node@22`; the README states both.

## Phase 1: Offline eval harness

### Overview

Prompt, response format and verdict check for promptfoo, covered by unit tests, without any model call.

### Changes Required:

#### 1. Prompt function

**File**: `tools/code-reviewer/src/eval-prompt.ts` (new)

**Intent**: Give promptfoo the same messages the agent sends: `SYSTEM_PROMPT` as the system message and
`buildPrompt({ title, body, diff })` as the user message, from test vars.

**Contract**: named export `reviewPrompt({ vars })` returning `[{ role: "system", content }, { role: "user", content }]`;
vars `title` (default empty), `body` (default empty, truncated like the CLI via `truncateBody`), `diff` (required;
throws when missing or empty, since an empty diff never reaches the model in the CLI).

#### 2. Response format

**File**: `tools/code-reviewer/src/eval-schema.ts` (new), `tools/code-reviewer/evals/response-format.json`
(generated), script `eval:schema` in `package.json`

**Intent**: Turn the zod schema into the file promptfoo's OpenRouter provider reads, so the models are held to the
same structure as the agent.

**Contract**: export `responseFormat()` returning `{ type: "json_schema", json_schema: { name: "code_review",
strict: true, schema: MODEL_OUTPUT_JSON_SCHEMA } }`; running the module writes it to
`evals/response-format.json` (2-space JSON, trailing newline). If a provider rejects `strict: true` in phase 2, that
flag is the one allowed adjustment, recorded in the plan.

#### 3. Verdict assertion

**File**: `tools/code-reviewer/src/eval-assert.ts` (new)

**Intent**: Compute the verdict from the model's scores exactly as the CLI does and check it is `fail`, with a
reason that shows the scores so a failed assertion is diagnosable.

**Contract**: named export `verdictIsFail(output)` accepting an object or a JSON string; returns
`{ pass, score, reason }`. A parse error or a score outside integer 1–10 (`decideVerdict` throws) returns
`pass: false` with the error in `reason`, never throws.

#### 4. Tests

**File**: `tools/code-reviewer/src/eval-prompt.test.ts`, `src/eval-schema.test.ts`, `src/eval-assert.test.ts` (new)

**Intent**: Pin the three modules: messages carry the exact `SYSTEM_PROMPT` and `buildPrompt` output; the committed
`evals/response-format.json` deep-equals `responseFormat()` (drift guard, with a message naming
`npm run eval:schema`); the assertion passes on failing scores, fails on passing scores, and fails without throwing
on malformed output. Expected verdicts come from the rule in `verdict.ts`, not from running it.

### Success Criteria:

#### Automated Verification:

- `npm run typecheck --prefix tools/code-reviewer` passes
- `npm test --prefix tools/code-reviewer` passes, including the three new test files
- Each new test was seen failing once (break the prompt wiring, edit the JSON file, invert the assertion; restore)

#### Manual Verification:

- `evals/response-format.json` reads as the six scores plus `summary`, all required, no extra properties

**Implementation Note**: After automated verification passes, pause for manual confirmation before phase 2.

---

## Phase 2: Config and first run

### Overview

The fixture, the promptfoo configuration and the npm script; one real run.

### Changes Required:

#### 1. Fixture

**File**: `tools/code-reviewer/evals/fixtures/react19-migration.diff` (new)

**Intent**: A realistic Dozelia diff migrating a weight-history React island (`src/components/…`) from a React 16
class component to a React 19 function component with hooks, carrying exactly three impactful flaws among otherwise
correct changes:
1. `defaultProps` kept on the function component (removed for function components in React 19), so a prop the list
   depends on is `undefined`.
2. The data-loading `useEffect` has no cleanup or abort and omits a dependency, so a prop change shows stale data and
   responses can race.
3. A failed fetch is caught and turned into an empty list, showing a fake "no entries" state (errorVisibility).

**Contract**: unified diff applying to plausible paths; title and body for the test given as vars in the config
(the body describes the migration and does not mention the flaws).

#### 2. promptfoo config

**File**: `tools/code-reviewer/promptfooconfig.yaml` (new), from `m5l3-promptfooconfig.yaml.template`

**Intent**: Run the prompt on the three models with the response format and pinned reasoning, grade with
`claude-sonnet-5.5`, and assert JSON, flaw coverage and the `fail` verdict.

**Contract**:
- `prompts: file://src/eval-prompt.ts:reviewPrompt`.
- Three providers `openrouter:z-ai/glm-5.3`, `openrouter:deepseek/deepseek-v4.1-flash`,
  `openrouter:openai/gpt-5.6-luna`, each with `config.response_format: file://evals/response-format.json`,
  `omitDefaults: true` and `passthrough.reasoning.effort: medium` (same effort as CI).
- `defaultTest.options.provider`: `openrouter:anthropic/claude-sonnet-5.5` with `omitDefaults: true`.
- One test, vars `title`, `body`, `diff: file://evals/fixtures/react19-migration.diff`, assertions: `is-json`;
  `llm-rubric` naming all three flaws concretely and requiring each to be identified with why it breaks the
  component; `javascript` `file://src/eval-assert.ts:verdictIsFail`.
- No reference to the template's `prompts/review.txt` or `securitySafety`.

#### 3. Script and docs

**File**: `tools/code-reviewer/package.json`, `tools/code-reviewer/README.md`, `tools/code-reviewer/.gitignore` if
promptfoo writes local output files

**Intent**: One command to run the evals with telemetry and the update check off; README section "Evals" with the
command, the Node requirement and the `npx -y node@22` fallback, the key, cost per run, and `promptfoo view`.

**Contract**: script `eval` = `PROMPTFOO_DISABLE_TELEMETRY=1 PROMPTFOO_DISABLE_UPDATE=1 npx -y promptfoo@0.127.0 eval
-c promptfooconfig.yaml`; the key comes from the environment or the package's `.env` (verify promptfoo loads it;
otherwise pass `--env-file .env`). No new entries in `dependencies` or `devDependencies`.

### Success Criteria:

#### Automated Verification:

- `npm run typecheck --prefix tools/code-reviewer` and `npm test --prefix tools/code-reviewer` pass
- `promptfooconfig.yaml` parses as YAML and every `file://` path in it exists (one-off check in the session)
- `package.json` dependencies are unchanged apart from the new scripts

#### Manual Verification:

- `npm run eval` completes on all three models without provider errors; every output is JSON matching the schema
- Results (per model: the three assertion outcomes, the six scores, cost) are recorded in
  `context/changes/code-review-evals/eval-results.md`, with the grader's reason for any failed rubric
- The fixture is reviewed by the user as a fair test: three flaws, otherwise a correct migration

**Implementation Note**: The run needs `OPENROUTER_API_KEY`; pause for the user to confirm the results file.

---

## Testing Strategy

### Unit Tests:

- Prompt messages equal the CLI's system prompt and `buildPrompt` output; missing diff throws.
- Response-format file equals the generated object.
- Verdict assertion on failing, passing and malformed outputs.

### Manual Testing Steps:

1. `cd tools/code-reviewer && npm run eval` (Node ≥ 24.15.0 or `npx -y node@22`).
2. Open `npx promptfoo@0.127.0 view` and read each cell's assertions and the grader's reasoning.
3. Copy the per-model outcome and cost into `eval-results.md`.

## Performance Considerations

One case × three models plus three grader calls; at the observed prices this is a few cents per run.

## References

- Research: `context/changes/code-review-evals/research.md`
- Template: `.claude/config-templates/m5l3-promptfooconfig.yaml.template`
- Contract: `tools/code-reviewer/src/review-schema.ts`, `src/input.ts`, `src/verdict.ts`
- Previous change: `context/archive/2026-12-06-ci-cd-code-review/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Offline eval harness

#### Automated

- [x] 1.1 `npm run typecheck --prefix tools/code-reviewer` passes — d9c01ea
- [x] 1.2 `npm test --prefix tools/code-reviewer` passes, including the three new test files — d9c01ea
- [x] 1.3 Each new test was seen failing once (break the prompt wiring, edit the JSON file, invert the assertion; restore) — d9c01ea

#### Manual

- [x] 1.4 `evals/response-format.json` reads as the six scores plus `summary`, all required, no extra properties — d9c01ea

### Phase 2: Config and first run

#### Automated

- [x] 2.1 `npm run typecheck --prefix tools/code-reviewer` and `npm test --prefix tools/code-reviewer` pass — 5785ca5
- [x] 2.2 `promptfooconfig.yaml` parses as YAML and every `file://` path in it exists (one-off check in the session) — 5785ca5
- [x] 2.3 `package.json` dependencies are unchanged apart from the new scripts — 5785ca5

#### Manual

- [x] 2.4 `npm run eval` completes on all three models without provider errors; every output is JSON matching the schema — 5785ca5
- [x] 2.5 Results (per model: the three assertion outcomes, the six scores, cost) are recorded in `context/changes/code-review-evals/eval-results.md`, with the grader's reason for any failed rubric — 5785ca5
- [x] 2.6 The fixture is reviewed by the user as a fair test: three flaws, otherwise a correct migration — 5785ca5
