// Verdict assertion for the promptfoo evals: computes the verdict from the model's scores exactly as the CLI does
// (decideVerdict) and passes only when it is `fail`.
import { SCORE_KEYS, type Scores } from "./review-schema.ts";
import { decideVerdict } from "./verdict.ts";

// Minimal shape of promptfoo's GradingResult; no promptfoo dependency.
export interface GradingResult {
  pass: boolean;
  score: number;
  reason: string;
}

export function verdictIsFail(output: unknown): GradingResult {
  try {
    const parsed: unknown = typeof output === "string" ? JSON.parse(output) : output;
    if (parsed === null || typeof parsed !== "object") {
      throw new Error(`Output is not a JSON object; got ${JSON.stringify(parsed)}.`);
    }
    const scores = parsed as Scores;
    const verdict = decideVerdict(scores);
    const shown = SCORE_KEYS.map((key) => `${key}=${String(scores[key])}`).join(", ");
    const pass = verdict === "fail";
    return { pass, score: pass ? 1 : 0, reason: `verdict=${verdict} (${shown})` };
  } catch (error) {
    // Never throw into promptfoo: a malformed output is a failed assertion whose reason carries the error.
    const message = error instanceof Error ? error.message : String(error);
    return { pass: false, score: 0, reason: `Cannot compute verdict: ${message}` };
  }
}
