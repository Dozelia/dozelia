---
date: 2026-12-06T15:33:31+0100
researcher: Claude (Opus 5.5) for lukaszgolojuch
git_commit: a53c83f
branch: feat/code-review-evals
repository: Dozelia/dozelia
topic: "Evals for tools/code-reviewer: prompt reuse, agent importability, promptfoo fit"
tags: [research, code-reviewer, evals, promptfoo, openrouter]
status: complete
last_updated: 2026-12-06
last_updated_by: Claude (Opus 5.5)
---

# Research: Evals for tools/code-reviewer

**Date**: 2026-12-06T15:33:31+0100
**Git Commit**: a53c83f (master after PR #46)
**Branch**: feat/code-review-evals

## Research Question

Analyse the current state of `tools/code-reviewer` for introducing evals: can the prompts be reused, can the agent
be imported, and does promptfoo fit the stack (otherwise, which open-source alternative)? Use current docs.

## Summary

promptfoo fits: it is an ESM Node package that loads `.ts` providers, prompts and assertions through tsx, has a
native OpenRouter provider that reports cost, and supports custom providers. Alternatives were not pursued.

The reviewer's contract is reusable as is: the system prompt, the zod schema and its JSON Schema, the prompt
builder and the verdict rule are pure exports. The agent call itself is not importable: `review()` is a private
function inside `src/index.ts`, and importing that file runs the CLI. The model does not return a verdict; code
computes it from six scores, so the template's `JSON.parse(output).verdict === "fail"` cannot work on raw model
output.

Two ways to run the same prompt on three models:

- **A. Built-in `openrouter:` providers** with a JSON `response_format` file generated from the zod schema, a prompt
  function importing `SYSTEM_PROMPT` and `buildPrompt`, and a transform or assertion that applies `decideVerdict`.
  Tests the prompt and schema, not the agent code path (`ToolLoopAgent`, `Output.object`).
- **B. One custom TS provider listed three times** (different `config.model`), calling an extracted, importable
  agent function. Tests exactly what CI runs and returns the verdict; the provider must report cost itself.

Local Node is v24.10.0, below promptfoo 0.127.0's `engines` (`^22.22.2 || ^24.15.0 || >=26`); CI uses 22.23.5.

## Detailed Findings

### Reusable contract (`tools/code-reviewer/src`)

- `review-schema.ts:5` exports `SYSTEM_PROMPT`. The file's header comment says the CLI, the CI action and evals read
  this one definition.
- `review-schema.ts:42` exports `MODEL_OUTPUT_SCHEMA` (six scores + `summary`, no verdict). `review-schema.ts:120`
  exports `MODEL_OUTPUT_JSON_SCHEMA` (draft-07), usable to generate a promptfoo `response_format` file.
- `input.ts:47` exports `buildPrompt({ title, body, diff })`, which wraps the inputs in `<pr_title>`, `<pr_body>` and
  `<diff>` blocks with an "untrusted data" line. `input.ts:43` exports `isEmptyDiff`.
- `verdict.ts:9` exports `decideVerdict(scores)`; it throws on a score outside integer 1–10. Thresholds are exported
  at `verdict.ts:5-7`.

### Agent call is not importable

- `index.ts:8` loads `dotenv/config`; `index.ts:15` and `index.ts:26` read `REVIEW_MODEL` and
  `REVIEW_REASONING_EFFORT` at module load.
- `index.ts:45` `async function review(prompt)` is not exported. It builds a `ToolLoopAgent` with
  `openrouter(MODEL, { usage: { include: true }, reasoning: { effort } })`, `Output.object(MODEL_OUTPUT_SCHEMA)`
  and `isStepCount(2)`, sums OpenRouter cost over steps, and adds `verdict` and `meta`.
- `index.ts:75` reads input at top level and `index.ts:88` can call `process.exit(1)`. Importing the module from an
  eval would run the CLI. Option B needs `review()` moved into its own module taking model and effort as arguments,
  with `index.ts` reduced to the CLI wrapper.

### promptfoo (0.127.0, published 2026-12-02)

Sources: npm registry `promptfoo/latest`; promptfoo.dev docs pages for OpenRouter, OpenAI, custom providers,
prompts, llm-rubric, javascript assertions, configuration guide, command line, telemetry. Where docs were silent,
the published tarball's `dist/src` was read (marked "code"). Nothing was run.

- **Node:** `engines.node` = `^22.22.2 || ^24.15.0 || >=26`; the package depends on tsx. Local v24.10.0 does not
  satisfy it (run through `npx -y node@22`, as the repo already does for Stryker, or upgrade Node).
- **OpenRouter provider:** id `openrouter:<model>`, key from `OPENROUTER_API_KEY`. It extends the OpenAI chat
  provider (code), so `response_format` (inline or `file://` JSON/YAML holding the whole format object),
  `reasoning_effort` / `passthrough.reasoning` and `temperature` apply. The base sends `temperature: 0.1` when
  unset (code); `omitDefaults: true` suppresses it. Cost comes from OpenRouter's `usage.cost`.
- **Custom provider:** class with `id()` and `callApi(prompt, context)` returning
  `{ output, tokenUsage, cost, error }`; `options.config` arrives in the constructor. The same file can be listed
  several times with different `label` and `config`. `.ts` files are imported after `import("tsx")` (code), so a
  provider importing `./review-schema.ts` should load; inferred from code, not run.
- **Prompt function:** `file://prompts.ts:name` with `({ vars, provider })`. A returned messages array is
  JSON-stringified; built-in chat providers parse it as messages, a custom provider receives a string (code).
- **llm-rubric:** grader set by `defaultTest.options.provider` (or per test/assertion, or `--grader`). Object
  output is converted to a JSON string for the grader. `threshold` requires `score >= threshold`.
- **javascript assertion:** a one-line `value:` keeps `output`'s type (an object stays an object); multi-line needs
  `return`. `file://` assertion scripts go through the same loader (code).
- **transform:** provider `transformResponse` first, then one test-level `options.transform` (a test-level one
  replaces `defaultTest`'s). Fits computing the verdict for option A.
- **Running:** `promptfoo eval -c`, `--no-cache`, `--repeat`, `-o results.json|html`, `--no-write`; history in
  `~/.promptfoo`. Telemetry off with `PROMPTFOO_DISABLE_TELEMETRY=1`, update check off with
  `PROMPTFOO_DISABLE_UPDATE=1`; telemetry does not include prompts, outputs or keys.

### OpenRouter models (openrouter.ai/api/v1/models, 2026-12-06)

All four list `structured_outputs`, `response_format` and `reasoning`. USD per token, input / output:

| Model | Input | Output | `temperature` |
| --- | --- | --- | --- |
| `z-ai/glm-5.3` | 0.0000000697 | 0.0000014 | yes |
| `deepseek/deepseek-v4.1-flash` | 0.0000000503 | 0.00000048 | yes |
| `openai/gpt-5.6-luna` | 0.0000002 | 0.0000012 | no |
| `anthropic/claude-sonnet-5.5` (grader in the template) | 0.000002 | 0.00001 | no |

At the CI run on PR #44 (1,565 input tokens, 214 output) glm-5.3 cost $0.00058, so one test case on three models
plus a grader call is in the order of cents.

### Template mismatches (`.claude/config-templates/m5l3-promptfooconfig.yaml.template`)

- It assumes a `prompts/review.txt` copy of the system prompt; this package can import `SYSTEM_PROMPT` instead.
- Its javascript assertion reads `verdict` from model output; the verdict is computed in code here.
- Its second test checks `securitySafety`, which this schema does not have (closest: `dataIsolation`).
- The lesson's plan prompt asks for a React 16 → 19 migration diff; the system prompt is Dozelia-specific (Astro
  islands, React 19), so a React island migration fits the criteria (`conventions`, `errorVisibility`).

## Code References

- `tools/code-reviewer/src/review-schema.ts:5` — `SYSTEM_PROMPT`
- `tools/code-reviewer/src/review-schema.ts:42` — `MODEL_OUTPUT_SCHEMA`
- `tools/code-reviewer/src/review-schema.ts:120` — `MODEL_OUTPUT_JSON_SCHEMA`
- `tools/code-reviewer/src/input.ts:47` — `buildPrompt`
- `tools/code-reviewer/src/verdict.ts:9` — `decideVerdict`
- `tools/code-reviewer/src/index.ts:45` — private `review()`; `:75`, `:88` — top-level CLI side effects

## Architecture Insights

The package already separates contract (schema, prompt, verdict) from I/O (CLI, publish). Evals are a third
consumer of the contract; option B also needs the agent call to become a library function, which would leave the
CLI as a thin wrapper like `publish.ts`.

## Historical Context

- `context/archive/2026-12-06-ci-cd-code-review/plan.md:46` lists promptfoo evals as a separate next change.
- Observed in that change's runs (conversation, not in the repo): on `samples/sample-1.diff` glm-5.3 gave
  `dataIsolation` 5 for removed zod validation; on PR #43 the summary had 4 sentences and about 780 characters
  (limit 3 / 600); on PR #43 the model flagged the deliberately excluded `package-lock.json` as missing. Candidate
  eval cases.

## Related Research

- `context/archive/2026-12-06-ci-cd-code-review/research.md`

## Open Questions

- Option A (prompt through built-in providers) or B (custom provider over the extracted agent)?
- Grader model: the template's `anthropic/claude-sonnet-5.5` is about 30× glm-5.3's input price; acceptable for a
  handful of cases.
- Where evals run: locally only (ad hoc, like mutation testing) or also in CI.
- Reasoning effort per model: CI uses `medium`; whether evals pin the same.
