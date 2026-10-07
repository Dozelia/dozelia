// Shared reader for the repo's Supabase auth email templates (config.toml subjects + supabase/templates/*.html).
// Zero dependencies on purpose: used by the Vitest test and by scripts/push-email-templates.mjs.
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const EMAIL_TEMPLATE_TYPES = [
  "confirmation",
  "recovery",
  "magic_link",
  "email_change",
  "invite",
  "reauthentication",
];

export const REQUIRED_VARIABLE = {
  confirmation: "{{ .ConfirmationURL }}",
  recovery: "{{ .ConfirmationURL }}",
  magic_link: "{{ .ConfirmationURL }}",
  email_change: "{{ .ConfirmationURL }}",
  invite: "{{ .ConfirmationURL }}",
  reauthentication: "{{ .Token }}",
};

function readBlock(toml, type) {
  const lines = toml.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `[auth.email.template.${type}]`);
  if (start === -1) throw new Error(`config.toml has no [auth.email.template.${type}] block`);
  const values = {};
  for (const line of lines.slice(start + 1)) {
    if (line.trim().startsWith("[")) break;
    const match = /^\s*(subject|content_path)\s*=\s*"((?:[^"\\]|\\.)*)"\s*$/.exec(line);
    if (match) values[match[1]] = match[2];
  }
  return values;
}

export function readEmailTemplates(repoRoot) {
  const toml = readFileSync(resolve(repoRoot, "supabase/config.toml"), "utf8");
  return EMAIL_TEMPLATE_TYPES.map((type) => {
    const { subject, content_path: contentRel } = readBlock(toml, type);
    if (!subject) throw new Error(`Email template "${type}": subject missing in config.toml`);
    if (!contentRel) throw new Error(`Email template "${type}": content_path missing in config.toml`);
    const contentPath = resolve(repoRoot, contentRel);
    if (!existsSync(contentPath)) throw new Error(`Email template "${type}": file not found at ${contentRel}`);
    return { type, subject, contentPath, html: readFileSync(contentPath, "utf8") };
  });
}
