import { test } from "node:test";
import assert from "node:assert/strict";
import { COMMENT_MARKER, LABELS, buildComment, labelChanges } from "./github.ts";
import type { Review } from "./review-schema.ts";

const review: Review = {
  domainCorrectness: 8,
  dataIsolation: 4,
  errorVisibility: 7,
  testRiskCoverage: 3,
  conventions: 9,
  simplicity: 6,
  summary: "Brak filtra user_id w zapisie dawki.",
  verdict: "fail",
  meta: { model: "z-ai/glm-5.3", effort: "medium", inputTokens: 1000, outputTokens: 200, costUsd: 0.0012 },
};

test("comment starts with the hidden marker", () => {
  assert.ok(buildComment(review, { sha: "abcdef1234567890" }).startsWith(COMMENT_MARKER + "\n"));
});

test("comment shows the verdict, scores with thresholds, summary, short sha, model and cost", () => {
  const body = buildComment(review, { sha: "abcdef1234567890" });
  assert.match(body, /## AI Code Review: niezaliczone/);
  assert.match(body, /\| Izolacja danych \| 4\/10 \| ≤ 4 \| \*\*poniżej progu\*\* \|/);
  assert.match(body, /\| Widoczność błędów \| 7\/10 \| ≤ 4 \| ok \|/);
  assert.match(body, /\| Testy wg ryzyka \| 3\/10 \| ≤ 3 \| \*\*poniżej progu\*\* \|/);
  assert.match(body, /\| Konwencje \| 9\/10 \| ≤ 3 \| ok \|/);
  assert.match(body, /Poprawność domenowa \| 8\/10/);
  assert.match(body, /Prostota \| 6\/10/);
  assert.match(body, /Brak filtra user_id w zapisie dawki\./);
  assert.match(body, /`abcdef1`/);
  assert.ok(!body.includes("abcdef12"));
  assert.match(body, /z-ai\/glm-5\.3/);
  assert.match(body, /medium/);
  assert.match(body, /\$0\.0012/);
});

test("a passing review says so", () => {
  assert.match(buildComment({ ...review, verdict: "pass" }, { sha: "abc1234" }), /## AI Code Review: zaliczone/);
});

test("an empty-diff review renders without a model or a cost", () => {
  const body = buildComment(
    { ...review, verdict: "pass", meta: { model: "none", effort: "none", inputTokens: 0, outputTokens: 0, costUsd: 0 } },
    { sha: "abc1234" },
  );
  assert.match(body, /pusty diff/);
  assert.match(body, /brak wywołania modelu/);
  assert.ok(!body.includes("$0"));
});

test("pass adds ai-cr:passed and removes ai-cr:failed and ai-cr:review", () => {
  assert.deepEqual(labelChanges("pass"), { add: "ai-cr:passed", remove: ["ai-cr:failed", "ai-cr:review"] });
});

test("fail adds ai-cr:failed and removes ai-cr:passed and ai-cr:review", () => {
  assert.deepEqual(labelChanges("fail"), { add: "ai-cr:failed", remove: ["ai-cr:passed", "ai-cr:review"] });
});

test("label colours are green for passed and red for failed", () => {
  assert.equal(LABELS.passed.color, "0E8A16");
  assert.equal(LABELS.failed.color, "B60205");
});
