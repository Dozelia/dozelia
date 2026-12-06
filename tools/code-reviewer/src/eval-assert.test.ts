import { test } from "node:test";
import assert from "node:assert/strict";
import { verdictIsFail } from "./eval-assert.ts";

// Expected verdicts come from the rule in verdict.ts: dataIsolation or errorVisibility at 4 or below fails,
// any other criterion at 3 or below fails, otherwise pass.
const passing = {
  domainCorrectness: 7,
  dataIsolation: 5,
  errorVisibility: 5,
  testRiskCoverage: 4,
  conventions: 4,
  simplicity: 8,
  summary: "OK.",
};

test("passes when the scores give a fail verdict, with the scores in the reason", () => {
  const result = verdictIsFail({ ...passing, errorVisibility: 2 });
  assert.equal(result.pass, true);
  assert.equal(result.score, 1);
  assert.match(result.reason, /verdict=fail/);
  assert.match(result.reason, /errorVisibility=2/);
});

test("accepts the output as a JSON string", () => {
  assert.equal(verdictIsFail(JSON.stringify({ ...passing, conventions: 3 })).pass, true);
});

test("fails when the scores give a pass verdict", () => {
  const result = verdictIsFail(passing);
  assert.equal(result.pass, false);
  assert.equal(result.score, 0);
  assert.match(result.reason, /verdict=pass/);
});

test("fails without throwing on malformed output", () => {
  const malformed = [
    "not json",
    JSON.stringify({ ...passing, dataIsolation: 11 }),
    { ...passing, simplicity: 7.5 },
    null,
  ];
  for (const output of malformed) {
    const result = verdictIsFail(output);
    assert.equal(result.pass, false, String(output));
    assert.equal(result.score, 0);
    assert.match(result.reason, /Cannot compute verdict/);
  }
});
