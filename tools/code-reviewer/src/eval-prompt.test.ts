import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewPrompt } from "./eval-prompt.ts";
import { SYSTEM_PROMPT } from "./review-schema.ts";
import { MAX_BODY_CHARS, buildPrompt } from "./input.ts";

test("messages carry the CLI's system prompt and buildPrompt output", () => {
  const messages = reviewPrompt({ vars: { title: "T", body: "B", diff: "diff --git a/x b/x" } });
  assert.deepEqual(messages, [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: buildPrompt({ title: "T", body: "B", diff: "diff --git a/x b/x" }) },
  ]);
});

test("missing title and body default to empty, as in the CLI", () => {
  const [, user] = reviewPrompt({ vars: { diff: "D" } });
  assert.equal(user.content, buildPrompt({ title: "", body: "", diff: "D" }));
});

test("body over 4000 characters is truncated like the CLI", () => {
  const [, user] = reviewPrompt({ vars: { body: "b".repeat(MAX_BODY_CHARS + 1), diff: "D" } });
  assert.ok(!user.content.includes("b".repeat(MAX_BODY_CHARS + 1)));
  assert.match(user.content, /obcięty/);
});

test("missing or empty diff throws", () => {
  assert.throws(() => reviewPrompt({ vars: { title: "T" } }), /diff/);
  assert.throws(() => reviewPrompt({ vars: { diff: "  \n" } }), /diff/);
});
