/* eslint-disable -- one-off capture tooling, plain Node script */
// Captures stripped text + user-facing attributes of the entry screens in 15 states, so wording can be diffed before/after.
// Local only. Usage: BASE_URL=http://localhost:4351 node capture.mjs <out-dir> [--html] [--only=<state>,...]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4351";
if (!["localhost", "127.0.0.1"].includes(new URL(BASE_URL).hostname)) throw new Error("BASE_URL must be local");
const outDir = process.argv[2];
const saveHtml = process.argv.includes("--html");
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7).split(",");
if (!outDir) throw new Error("usage: node capture.mjs <out-dir> [--html] [--only=a,b]");
mkdirSync(outDir, { recursive: true });
const password = "Capture-Test-Passw0rd!";

function makeSession() {
  const jar = new Map();
  const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  return async function request(path, { method = "GET", form } = {}) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        Cookie: cookieHeader(),
        Origin: BASE_URL,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? new URLSearchParams(form).toString() : undefined,
    });
    for (const raw of response.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const [name, ...rest] = pair.split("=");
      if (attrs.some((a) => /max-age=0/i.test(a.trim()))) jar.delete(name.trim());
      else jar.set(name.trim(), rest.join("="));
    }
    return { status: response.status, location: response.headers.get("location") ?? "", body: await response.text() };
  };
}

const decode = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&#x27;", "'")
    .replaceAll("&amp;", "&");

// A tag, allowing ">" inside quoted attribute values (e.g. class="has-[>svg]:px-3").
const TAG = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;

function strip(html, email) {
  let text = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(TAG, " ");
  text = decode(text);
  if (email) text = text.replaceAll(email, "<EMAIL>");
  return text.replace(/\s+/g, " ").trim();
}

function attributes(html, email) {
  const lines = [];
  const noIslands = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  for (const tag of noIslands.match(/<[a-zA-Z](?:"[^"]*"|'[^']*'|[^'">])*>/g) ?? []) {
    if (/^<astro-island/i.test(tag)) {
      // island props are serialized data, not user-facing attributes
      continue;
    }
    const name = tag.match(/^<([a-zA-Z0-9-]+)/)[1].toLowerCase();
    for (const attr of ["placeholder", "aria-label", "title", "alt"]) {
      const m = tag.match(new RegExp(`[\\s]${attr}="([^"]*)"`));
      if (m) lines.push(`${name}[${attr}]=${decode(m[1])}`);
    }
    const isSubmit = name === "button" || (name === "input" && /type="(submit|button)"/.test(tag));
    if (isSubmit) {
      const m = tag.match(/[\s]value="([^"]*)"/);
      if (m) lines.push(`${name}[value]=${decode(m[1])}`);
    }
  }
  return lines.map((l) => (email ? l.replaceAll(email, "<EMAIL>") : l));
}

const states = [
  { name: "1-home-signed-out", run: (r) => r("/") },
  {
    name: "2-home-deleted",
    account: true,
    async run(r) {
      await r("/api/auth/signin", { method: "POST", form: this.creds });
      const del = await r("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } });
      if (!del.location.startsWith("/?deleted=1")) throw new Error(`delete -> ${del.status} ${del.location}`);
      return r(del.location);
    },
  },
  {
    name: "3-home-signed-in",
    account: true,
    async run(r) {
      await r("/api/auth/signin", { method: "POST", form: this.creds });
      return r("/");
    },
  },
  { name: "4-signin-default", run: (r) => r("/auth/signin") },
  { name: "5-signin-invalid-credentials", run: (r) => r("/auth/signin?error=invalid_credentials") },
  { name: "6-signin-raw-query", run: (r) => r("/auth/signin?error=Invalid%20login%20credentials") },
  { name: "7-signin-service-unavailable", run: (r) => r("/auth/signin?error=service_unavailable") },
  { name: "8-signin-email-not-confirmed", run: (r) => r("/auth/signin?error=email_not_confirmed") },
  { name: "9-signin-rate-limited", run: (r) => r("/auth/signin?error=rate_limited") },
  { name: "10-signup-default", run: (r) => r("/auth/signup") },
  { name: "11-signup-email-taken", run: (r) => r("/auth/signup?error=email_taken") },
  { name: "12-signup-weak-password", run: (r) => r("/auth/signup?error=weak_password") },
  { name: "13-signup-disabled", run: (r) => r("/auth/signup?error=signup_disabled") },
  { name: "14-confirm-email-dev", run: (r) => r("/auth/confirm-email") },
  { name: "15-confirm-email-prod", run: (r) => r("/auth/confirm-email") },
];
const aliases = { "confirm-email-prod": "15-confirm-email-prod" };

let failed = 0;
for (const [index, state] of states.entries()) {
  const short = state.name.replace(/^\d+-/, "");
  const selected = only ? only.some((o) => o === state.name || o === short) : state.name !== "15-confirm-email-prod";
  if (!selected) continue;
  const request = makeSession();
  const email = `capture-${Date.now()}-${index}@example.com`;
  state.creds = { email, password };
  try {
    if (state.account) {
      const up = await request("/api/auth/signup", { method: "POST", form: state.creds });
      if (!up.location.startsWith("/auth/confirm-email")) throw new Error(`signup -> ${up.status} ${up.location}`);
    }
    const page = await state.run(request);
    if (page.status !== 200 || page.body.length < 500) throw new Error(`page -> ${page.status}, ${page.body.length} bytes`);
    const out = `${strip(page.body, email)}\n--- attributes ---\n${attributes(page.body, email).join("\n")}\n`;
    writeFileSync(join(outDir, `${state.name}.txt`), out);
    if (saveHtml) writeFileSync(join(outDir, `${state.name}.html`), page.body.replaceAll(email, "<EMAIL>"));
    console.log(`captured ${state.name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${state.name}: ${error.message}`);
  } finally {
    if (state.account) {
      await request("/api/auth/signin", { method: "POST", form: state.creds });
      await request("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } });
    }
  }
}
void aliases;
process.exit(failed ? 1 : 0);
