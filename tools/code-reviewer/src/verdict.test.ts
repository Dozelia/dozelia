import { test } from "node:test";
import assert from "node:assert/strict";
import { decideVerdict } from "./verdict.ts";
import type { Scores } from "./review-schema.ts";

// Expected verdicts come from the rule in context/changes/ci-cd-code-review/requirements.md.
const allFives: Scores = {
  domainCorrectness: 5,
  dataIsolation: 5,
  errorVisibility: 5,
  testRiskCoverage: 5,
  conventions: 5,
  simplicity: 5,
};

test("passes when every score is above its threshold", () => {
  assert.equal(decideVerdict(allFives), "pass");
});

test("fails when dataIsolation is 4, passes at 5", () => {
  assert.equal(decideVerdict({ ...allFives, dataIsolation: 4 }), "fail");
  assert.equal(decideVerdict({ ...allFives, dataIsolation: 5 }), "pass");
});

test("fails when errorVisibility is 4, passes at 5", () => {
  assert.equal(decideVerdict({ ...allFives, errorVisibility: 4 }), "fail");
  assert.equal(decideVerdict({ ...allFives, errorVisibility: 5 }), "pass");
});

test("fails when any other criterion is 3, passes at 4", () => {
  for (const key of ["domainCorrectness", "testRiskCoverage", "conventions", "simplicity"] as const) {
    assert.equal(decideVerdict({ ...allFives, [key]: 3 }), "fail", `${key}=3`);
    assert.equal(decideVerdict({ ...allFives, [key]: 4 }), "pass", `${key}=4`);
  }
});

test("rejects scores outside integer 1-10", () => {
  assert.throws(() => decideVerdict({ ...allFives, conventions: 0 }), /conventions/);
  assert.throws(() => decideVerdict({ ...allFives, conventions: 11 }), /conventions/);
  assert.throws(() => decideVerdict({ ...allFives, simplicity: 7.5 }), /simplicity/);
});
