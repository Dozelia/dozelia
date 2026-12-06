// Pure helpers for publishing a review to a pull request: the comment body and the label set for a verdict.
// The side effects (REST calls) live in publish.ts.
import { SCORE_KEYS, type Review, type ScoreKey, type Verdict } from "./review-schema.ts";
import { CRITICAL_KEYS, CRITICAL_THRESHOLD, GENERAL_THRESHOLD } from "./verdict.ts";

// Hidden marker that identifies the bot's comment, so later runs edit it instead of adding a new one.
export const COMMENT_MARKER = "<!-- dozelia-ai-code-review -->";

export const LABELS = {
  passed: { name: "ai-cr:passed", color: "0E8A16", description: "AI code review: passed" },
  failed: { name: "ai-cr:failed", color: "B60205", description: "AI code review: failed" },
  // Added by a person to re-run the review; created by hand, removed after every run.
  review: { name: "ai-cr:review" },
} as const;

const SCORE_LABELS: Record<ScoreKey, string> = {
  domainCorrectness: "Poprawność domenowa",
  dataIsolation: "Izolacja danych",
  errorVisibility: "Widoczność błędów",
  testRiskCoverage: "Testy wg ryzyka",
  conventions: "Konwencje",
  simplicity: "Prostota",
};

function failThreshold(key: ScoreKey): number {
  return (CRITICAL_KEYS as readonly string[]).includes(key) ? CRITICAL_THRESHOLD : GENERAL_THRESHOLD;
}

function formatCost(meta: Review["meta"]): string {
  if (meta.model === "none") return "brak wywołania modelu";
  return `$${meta.costUsd.toFixed(4)}`;
}

export function buildComment(review: Review, { sha }: { sha: string }): string {
  const heading = review.verdict === "pass" ? "## AI Code Review: zaliczone" : "## AI Code Review: niezaliczone";
  const rows = SCORE_KEYS.map((key) => {
    const value = review[key];
    const threshold = failThreshold(key);
    const status = value <= threshold ? "**poniżej progu**" : "ok";
    return `| ${SCORE_LABELS[key]} | ${value}/10 | ≤ ${threshold} | ${status} |`;
  });
  const { meta } = review;
  const model = meta.model === "none" ? "brak (pusty diff)" : `\`${meta.model}\` (effort: ${meta.effort})`;
  return [
    COMMENT_MARKER,
    heading,
    "",
    "| Kryterium | Ocena | Niezaliczone przy | Wynik |",
    "| --- | --- | --- | --- |",
    ...rows,
    "",
    review.summary,
    "",
    `<sub>Commit \`${sha.slice(0, 7)}\` · model: ${model} · koszt: ${formatCost(meta)}</sub>`,
    "",
  ].join("\n");
}

export function labelChanges(verdict: Verdict): { add: string; remove: string[] } {
  const add = verdict === "pass" ? LABELS.passed.name : LABELS.failed.name;
  const other = verdict === "pass" ? LABELS.failed.name : LABELS.passed.name;
  return { add, remove: [other, LABELS.review.name] };
}
