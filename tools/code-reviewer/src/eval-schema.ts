// Response format for the promptfoo evals: promptfoo's OpenRouter provider reads it from evals/response-format.json,
// so the models are held to the same structure as the agent. Regenerate with `npm run eval:schema`.
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { MODEL_OUTPUT_JSON_SCHEMA } from "./review-schema.ts";

export const RESPONSE_FORMAT_FILE = new URL("../evals/response-format.json", import.meta.url);

export function responseFormat() {
  return {
    type: "json_schema",
    json_schema: { name: "code_review", strict: true, schema: MODEL_OUTPUT_JSON_SCHEMA },
  } as const;
}

export function serializeResponseFormat(): string {
  return JSON.stringify(responseFormat(), null, 2) + "\n";
}

// Write only when run directly, so tests can import this module without touching the file.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(RESPONSE_FORMAT_FILE, serializeResponseFormat());
}
