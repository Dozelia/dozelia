// Wording proof for the shared doctor page and summary (S-51): captures the text of <main> and of <body>, plus status and
// privacy headers of shared states. Local Supabase only.
// Usage: BASE_URL=http://localhost:4381 node capture.mjs <out-dir> [--html]
// Each state uses a fresh synthetic account that is deleted again via /api/account/delete.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { URL } from "node:url";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4381";
let parsed;
try {
  parsed = new URL(BASE_URL);
} catch {
  parsed = null;
}
const host = parsed?.hostname;
if ((host !== "localhost" && host !== "127.0.0.1") || parsed.username || parsed.password) {
  console.error(`refusing non-local BASE_URL: ${BASE_URL}`);
  process.exit(2);
}
const outDir = process.argv[2];
const saveHtml = process.argv.includes("--html");
if (!outDir) throw new Error("usage: node capture.mjs <out-dir> [--html]");
mkdirSync(outDir, { recursive: true });

const password = "Capture-Test-Passw0rd!";
const todayWarsaw = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
console.log(`capture date (Europe/Warsaw): ${todayWarsaw}`);

function makeSession() {
  const jar = new Map();
  const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  async function request(path, { method = "GET", form, anonymous = false } = {}) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        ...(anonymous ? {} : { Cookie: cookieHeader() }),
        Origin: BASE_URL,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      },
      body: form ? (form instanceof URLSearchParams ? form : new URLSearchParams(form)).toString() : undefined,
    });
    for (const raw of response.headers.getSetCookie()) {
      const [pair, ...attrs] = raw.split(";");
      const [name, ...rest] = pair.split("=");
      if (attrs.some((a) => /max-age=0/i.test(a.trim()))) jar.delete(name.trim());
      else jar.set(name.trim(), rest.join("="));
    }
    return { status: response.status, location: response.headers.get("location") ?? "", body: await response.text() };
  }
  return request;
}

const decode = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");

const BLOCK =
  /<\/?(p|div|li|ul|ol|h[1-6]|section|article|header|footer|main|nav|aside|form|table|thead|tbody|tr|td|th|details|summary|label|button|a|br|dl|dt|dd|fieldset|legend|figure|figcaption)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;

// One line per block element; e-mail and share token masked; dates kept.
function strip(html, email) {
  const text = decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(BLOCK, "\n")
      .replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, " "),
  )
    .replaceAll(email, "<EMAIL>")
    .replace(/\/shared\/[A-Za-z0-9_-]{16,}/g, "/shared/<TOKEN>");
  return (
    text
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n") + "\n"
  );
}

function section(html, tag) {
  const m = html.match(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`, "i"));
  return m ? m[0] : "";
}

const HEADER_NAMES = ["x-robots-tag", "cache-control", "referrer-policy", "retry-after"];
const mask = (s, email) => s.replaceAll(email, "<EMAIL>").replace(/\/shared\/[A-Za-z0-9_-]{16,}/g, "/shared/<TOKEN>");

async function anonGet(path) {
  const response = await fetch(BASE_URL + path, { redirect: "manual" });
  return { status: response.status, headers: response.headers, body: await response.text() };
}

function writeShared(name, res, email) {
  writeFileSync(join(outDir, `${name}.main.txt`), strip(section(res.body, "main"), email));
  writeFileSync(join(outDir, `${name}.page.txt`), strip(section(res.body, "body"), email));
  const lines = [`status: ${res.status}`, ...HEADER_NAMES.map((h) => `${h}: ${res.headers.get(h) ?? "-"}`)];
  writeFileSync(join(outDir, `${name}.headers.txt`), lines.join("\n") + "\n");
  if (saveHtml) writeFileSync(join(outDir, `${name}.html`), mask(res.body, email));
  console.log(`captured ${name} (${res.status})`);
}

const states = [
  { name: "summary", page: "/summary", dose: true, weight: true, nausea: true },
  { name: "shared", share: true, dose: true, weight: true, nausea: true },
  { name: "shared-empty", share: true },
  { name: "shared-revoked", share: true, dose: true, revoke: true },
  { name: "shared-not-found", notFound: true },
  { name: "shared-limited", limited: true },
];

let failed = 0;
for (const [index, state] of states.entries()) {
  const request = makeSession();
  const email = `capture-${Date.now()}-${index}@example.com`;
  let signedIn = false;
  const must = (label, result, prefix) => {
    if (!result.location.startsWith(prefix))
      throw new Error(`${state.name}: ${label} -> ${result.status} ${result.location}`);
  };
  try {
    if (state.notFound) {
      writeShared(state.name, await anonGet("/shared/bad"), email);
      continue;
    }
    if (state.limited) {
      let last = null;
      for (let i = 0; i < 60; i++) {
        last = await anonGet("/shared/bad");
        if (last.status === 429) break;
      }
      if (last?.status !== 429) throw new Error(`${state.name}: no 429 after 60 requests`);
      writeShared(state.name, last, email);
      continue;
    }
    must(
      "signup",
      await request("/api/auth/signup", { method: "POST", form: { email, password } }),
      "/auth/confirm-email",
    );
    must("signin", await request("/api/auth/signin", { method: "POST", form: { email, password } }), "/");
    signedIn = true;
    if (state.weight) {
      must(
        "weight",
        await request("/api/weights", { method: "POST", form: { entry_date: todayWarsaw, weight: "82.5" } }),
        "/weight",
      );
    }
    if (state.nausea) {
      must("nausea", await request("/api/nausea", { method: "POST", form: { nausea: "1" } }), "/dashboard?success=");
    }
    if (state.dose) {
      must(
        "dose",
        await request("/api/doses", { method: "POST", form: { drug: "ozempic", dose_date: todayWarsaw } }),
        "/dashboard?success=1",
      );
    }
    if (state.page) {
      const page = await request(state.page);
      if (page.status !== 200) throw new Error(`${state.name}: ${state.page} -> ${page.status}`);
      writeFileSync(join(outDir, `${state.name}.main.txt`), strip(section(page.body, "main"), email));
      writeFileSync(join(outDir, `${state.name}.page.txt`), strip(section(page.body, "body"), email));
      if (saveHtml) writeFileSync(join(outDir, `${state.name}.html`), mask(page.body, email));
      console.log(`captured ${state.name}`);
    }
    if (state.share) {
      const created = await request("/summary/share", { method: "POST", form: { lifetime_days: "7", consent: "1" } });
      if (created.status !== 200) throw new Error(`${state.name}: share create -> ${created.status}`);
      const m = created.body.match(/\/shared\/[A-Za-z0-9_-]{16,}/);
      if (!m) throw new Error(`${state.name}: no share link in page`);
      if (state.revoke) {
        const list = await request("/summary");
        const id = list.body.match(/name="share_id" value="([^"]+)"/)?.[1];
        if (!id) throw new Error(`${state.name}: no share_id in /summary`);
        must(
          "revoke",
          await request("/api/summary/shares/revoke", { method: "POST", form: { share_id: id } }),
          "/summary?success=share_revoked",
        );
      }
      // Fetched without cookies while the owner's account still exists (deleting it cascades the link).
      writeShared(state.name, await anonGet(m[0]), email);
    }
  } catch (error) {
    failed++;
    console.log(`FAIL ${state.name}: ${error.message}`);
  } finally {
    if (signedIn) {
      const deleted = await request("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } });
      const ok = deleted.location.startsWith("/?deleted=1") || deleted.location === "/";
      console.log(
        `  delete ${state.name}: ${ok ? `ok (${deleted.location})` : `FAILED ${deleted.status} ${deleted.location}`}`,
      );
      if (!ok) failed++;
    }
  }
}
process.exit(failed ? 1 : 0);
