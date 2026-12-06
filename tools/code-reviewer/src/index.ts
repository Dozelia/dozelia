// Code-review agent entry point: a pull request diff in, a structured review (JSON) on stdout,
// token usage and cost on stderr.
//
//   git diff | npm run review                       # working-tree changes
//   npm run review                                  # samples/sample-1.diff
//   npm run review -- sample-2                      # samples/sample-2.diff
//   DIFF_FILE=pr.diff PR_TITLE=… PR_BODY=… npm run review   # CI
import "dotenv/config";
import { Output, ToolLoopAgent, isStepCount } from "ai";
import { openrouter } from "@openrouter/ai-sdk-provider";
import { MODEL_OUTPUT_SCHEMA, SCORE_KEYS, SYSTEM_PROMPT, type ModelOutput, type Review } from "./review-schema.ts";
import { decideVerdict } from "./verdict.ts";
import { buildPrompt, isEmptyDiff, readReviewInput, readStdinText, readTextFile } from "./input.ts";

const MODEL = process.env.REVIEW_MODEL ?? "z-ai/glm-5.3";
const EFFORTS = ["none", "minimal", "low", "medium", "high", "xhigh"] as const;
type Effort = (typeof EFFORTS)[number];

function reasoningEffort(): Effort {
  const value = process.env.REVIEW_REASONING_EFFORT ?? "medium";
  if (!(EFFORTS as readonly string[]).includes(value)) {
    throw new Error(`REVIEW_REASONING_EFFORT must be one of ${EFFORTS.join(", ")}; got "${value}".`);
  }
  return value as Effort;
}
const EFFORT = reasoningEffort();

function stepCost(providerMetadata: unknown): number {
  const cost = (providerMetadata as { openrouter?: { usage?: { cost?: unknown } } } | undefined)?.openrouter?.usage
    ?.cost;
  return typeof cost === "number" ? cost : 0;
}

// A PR that changes only paths excluded from the diff (planning docs, lock files) is not sent to the model.
function emptyDiffReview(): Review {
  const scores = Object.fromEntries(SCORE_KEYS.map((key) => [key, 10])) as Pick<ModelOutput, (typeof SCORE_KEYS)[number]>;
  return {
    ...scores,
    summary: "Brak zmian w plikach objętych review (zmieniono tylko pliki wyłączone z diffu).",
    verdict: "pass",
    meta: { model: "none", effort: "none", inputTokens: 0, outputTokens: 0, costUsd: 0 },
  };
}

async function review(prompt: string): Promise<Review> {
  const reviewer = new ToolLoopAgent({
    model: openrouter(MODEL, { usage: { include: true }, reasoning: { effort: EFFORT } }),
    instructions: SYSTEM_PROMPT,
    tools: {},
    output: Output.object({ schema: MODEL_OUTPUT_SCHEMA }),
    stopWhen: isStepCount(2),
  });

  const { output, usage, steps } = await reviewer.generate({ prompt });

  const costUsd = steps.reduce((sum, step) => sum + stepCost(step.providerMetadata), 0);
  console.error(
    `model=${MODEL} effort=${EFFORT} steps=${steps.length} in=${usage.inputTokens ?? "?"} ` +
      `out=${usage.outputTokens ?? "?"} (reasoning=${usage.outputTokenDetails.reasoningTokens ?? "?"}) ` +
      `cost=$${costUsd.toFixed(6)}`,
  );
  return {
    ...output,
    verdict: decideVerdict(output),
    meta: {
      model: MODEL,
      effort: EFFORT,
      inputTokens: usage.inputTokens ?? null,
      outputTokens: usage.outputTokens ?? null,
      costUsd,
    },
  };
}

const input = await readReviewInput({
  env: process.env,
  readStdin: readStdinText,
  readTextFile,
  sampleName: process.argv[2],
});

if (isEmptyDiff(input.diff)) {
  console.error("Empty diff: no reviewed files changed, skipping the model call.");
  console.log(JSON.stringify(emptyDiffReview(), null, 2));
} else {
  if (!process.env.OPENROUTER_API_KEY) {
    console.error("OPENROUTER_API_KEY is not set. Copy .env.example to .env and add your key.");
    process.exit(1);
  }
  console.log(JSON.stringify(await review(buildPrompt(input)), null, 2));
}
