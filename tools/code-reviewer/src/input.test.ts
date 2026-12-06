import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_BODY_CHARS, buildPrompt, isEmptyDiff, readReviewInput, truncateBody, type InputSources } from "./input.ts";

function sources(overrides: Partial<InputSources> & { files?: Record<string, string> }): InputSources {
  const files = overrides.files ?? {};
  return {
    env: overrides.env ?? {},
    readStdin: overrides.readStdin ?? (async () => null),
    readTextFile:
      overrides.readTextFile ??
      (async (path: string) => {
        const hit = Object.entries(files).find(([name]) => path.endsWith(name));
        if (!hit) throw new Error(`unexpected read: ${path}`);
        return hit[1];
      }),
    sampleName: overrides.sampleName,
  };
}

test("body up to 4000 characters is kept as is", () => {
  const body = "a".repeat(MAX_BODY_CHARS);
  assert.equal(truncateBody(body), body);
});

test("body over 4000 characters is cut with a visible note", () => {
  const result = truncateBody("a".repeat(MAX_BODY_CHARS + 1));
  assert.ok(result.startsWith("a".repeat(MAX_BODY_CHARS)));
  assert.ok(!result.startsWith("a".repeat(MAX_BODY_CHARS + 1)));
  assert.match(result, /obcięty/);
});

test("DIFF_FILE wins over piped stdin", async () => {
  const input = await readReviewInput(
    sources({ env: { DIFF_FILE: "/tmp/pr.diff" }, readStdin: async () => "stdin diff", files: { "pr.diff": "file diff" } }),
  );
  assert.equal(input.diff, "file diff");
});

test("piped stdin is used when DIFF_FILE is unset", async () => {
  const input = await readReviewInput(sources({ readStdin: async () => "stdin diff" }));
  assert.equal(input.diff, "stdin diff");
});

test("falls back to the named sample when nothing is piped", async () => {
  const input = await readReviewInput(sources({ sampleName: "sample-2", files: { "samples/sample-2.diff": "sample" } }));
  assert.equal(input.diff, "sample");
});

test("title and truncated body come from the environment", async () => {
  const input = await readReviewInput(
    sources({ env: { PR_TITLE: "feat: x", PR_BODY: "b".repeat(MAX_BODY_CHARS + 10) }, readStdin: async () => "d" }),
  );
  assert.equal(input.title, "feat: x");
  assert.match(input.body, /obcięty/);
});

test("an empty DIFF_FILE is an empty diff", async () => {
  const input = await readReviewInput(sources({ env: { DIFF_FILE: "/tmp/empty.diff" }, files: { "empty.diff": "\n" } }));
  assert.equal(isEmptyDiff(input.diff), true);
  assert.equal(isEmptyDiff("diff --git a/x b/x"), false);
});

test("prompt wraps title, body and diff in labelled blocks", () => {
  const prompt = buildPrompt({ title: "T", body: "B", diff: "D" });
  assert.match(prompt, /<pr_title>\nT\n<\/pr_title>/);
  assert.match(prompt, /<pr_body>\nB\n<\/pr_body>/);
  assert.match(prompt, /<diff>\nD\n<\/diff>/);
  assert.match(prompt, /niezaufane dane/);
});
