import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RESPONSE_FORMAT_FILE, responseFormat } from "./eval-schema.ts";

test("committed evals/response-format.json matches the zod schema", () => {
  const committed: unknown = JSON.parse(readFileSync(RESPONSE_FORMAT_FILE, "utf8"));
  assert.deepEqual(
    committed,
    responseFormat(),
    "evals/response-format.json is out of date; run `npm run eval:schema` in tools/code-reviewer.",
  );
});
