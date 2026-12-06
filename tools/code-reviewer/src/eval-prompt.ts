// Prompt function for the promptfoo evals (promptfooconfig.yaml): the same system and user messages the agent sends,
// built from the CLI's own exports so the evals never test a copy of the prompt.
import { SYSTEM_PROMPT } from "./review-schema.ts";
import { buildPrompt, isEmptyDiff, truncateBody } from "./input.ts";

// Minimal shape of what promptfoo passes to a prompt function; no promptfoo dependency.
export interface PromptContext {
  vars: Record<string, unknown>;
}

export interface ChatMessage {
  role: "system" | "user";
  content: string;
}

const asText = (value: unknown): string => (value === undefined || value === null ? "" : String(value));

export function reviewPrompt({ vars }: PromptContext): ChatMessage[] {
  const diff = asText(vars.diff);
  // The CLI never sends an empty diff to the model, so an eval case without one is a broken case.
  if (isEmptyDiff(diff)) throw new Error("Eval var `diff` is missing or empty.");
  const user = buildPrompt({ title: asText(vars.title), body: truncateBody(asText(vars.body)), diff });
  return [
    { role: "system", content: SYSTEM_PROMPT },
    { role: "user", content: user },
  ];
}
