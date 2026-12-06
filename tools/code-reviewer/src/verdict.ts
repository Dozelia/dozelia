import { SCORE_KEYS, type Scores, type Verdict } from "./review-schema.ts";

// Rule from context/changes/ci-cd-code-review/requirements.md: the two criteria that protect health data and
// failure visibility fail the review at 4 or below; any other criterion fails it at 3 or below.
export const CRITICAL_THRESHOLD = 4;
export const GENERAL_THRESHOLD = 3;
export const CRITICAL_KEYS = ["dataIsolation", "errorVisibility"] as const;

export function decideVerdict(scores: Scores): Verdict {
  for (const key of SCORE_KEYS) {
    const value = scores[key];
    if (!Number.isInteger(value) || value < 1 || value > 10) {
      throw new Error(`Score ${key} must be an integer from 1 to 10; got ${String(value)}.`);
    }
  }
  if (scores.dataIsolation <= CRITICAL_THRESHOLD || scores.errorVisibility <= CRITICAL_THRESHOLD) return "fail";
  if (SCORE_KEYS.some((key) => scores[key] <= GENERAL_THRESHOLD)) return "fail";
  return "pass";
}
