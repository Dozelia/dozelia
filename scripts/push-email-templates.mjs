// Compare (--check, default) or apply (--apply) the repo's Polish auth email templates to the hosted Supabase project.
// Uses the Management API and touches only mailer subject/template fields. Zero dependencies on purpose.
// Env: SUPABASE_ACCESS_TOKEN (personal access token), SUPABASE_PROJECT_REF. Neither is ever printed.
import { resolve } from "node:path";
import { URL } from "node:url";
import { readEmailTemplates } from "./email-templates.mjs";

const repoRoot = resolve(import.meta.dirname, "..");
// SUPABASE_API_URL exists only to test against a local mock; never send the access token anywhere else.
const apiBase = process.env.SUPABASE_API_URL ?? "https://api.supabase.com";
const LOOPBACK_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

const normalize = (text) =>
  String(text ?? "")
    .replace(/\r\n/g, "\n")
    .trim();
const subjectField = (type) => `mailer_subjects_${type}`;
const bodyField = (type) => `mailer_templates_${type}_content`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

async function callApi(ref, token, init = {}) {
  const response = await fetch(`${apiBase}/v1/projects/${ref}/config/auth`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!response.ok) fail(`Supabase Management API ${init.method ?? "GET"} failed: HTTP ${response.status}`);
  return response.json();
}

function compare(templates, remote) {
  let allOk = true;
  for (const { type, subject, html } of templates) {
    const subjectOk = normalize(remote[subjectField(type)]) === normalize(subject);
    const bodyOk = normalize(remote[bodyField(type)]) === normalize(html);
    allOk &&= subjectOk && bodyOk;
    console.log(`${type}: subject ${subjectOk ? "ok" : "differs"}, body ${bodyOk ? "ok" : "differs"}`);
  }
  const enabledNotifications = Object.entries(remote)
    .filter(([key, value]) => /^mailer_notifications_.*_enabled$/.test(key) && value === true)
    .map(([key]) => key);
  for (const key of enabledNotifications) console.log(`security notification enabled (not translated): ${key}`);
  console.log(`mailer_autoconfirm: ${String(remote.mailer_autoconfirm)}`);
  console.log(`site_url: ${String(remote.site_url)}`);
  console.log(`custom SMTP set: ${remote.smtp_host ? "yes" : "no"}`);
  return allOk && enabledNotifications.length === 0;
}

export async function main(argv = process.argv.slice(2), env = process.env) {
  const apply = argv.includes("--apply");
  const token = env.SUPABASE_ACCESS_TOKEN;
  const ref = env.SUPABASE_PROJECT_REF;
  const missing = ["SUPABASE_ACCESS_TOKEN", "SUPABASE_PROJECT_REF"].filter((name) => !env[name]);
  if (missing.length > 0) fail(`Missing required environment variable(s): ${missing.join(", ")}`);
  if (env.SUPABASE_API_URL !== undefined) {
    let host;
    try {
      host = new URL(env.SUPABASE_API_URL).hostname;
    } catch {
      host = undefined;
    }
    if (!LOOPBACK_HOSTS.includes(host)) fail("SUPABASE_API_URL may only point at a local mock (127.0.0.1/localhost)");
  }

  let templates;
  try {
    templates = readEmailTemplates(repoRoot);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }

  let remote = await callApi(ref, token);
  if (apply) {
    const body = {};
    for (const { type, subject, html } of templates) {
      for (const field of [subjectField(type), bodyField(type)]) {
        if (!(field in remote)) fail(`Refusing to apply: field ${field} is absent from the project's auth config`);
      }
      body[subjectField(type)] = subject;
      body[bodyField(type)] = html;
    }
    await callApi(ref, token, { method: "PATCH", body: JSON.stringify(body) });
    console.log("Applied six Polish templates (mailer subject/template fields only). Re-checking...");
    remote = await callApi(ref, token);
  }
  process.exit(compare(templates, remote) ? 0 : 1);
}

await main();
