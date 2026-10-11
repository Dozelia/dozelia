// Captures the stripped text and form controls of /profile and /taper in 15 states so wording and the
// form contract can be diffed before/after the redesign. Local Supabase only.
// Usage: BASE_URL=http://localhost:4361 node capture.mjs <out-dir> [--html]
// Each state uses a fresh synthetic account that is deleted again via /api/account/delete.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { URL } from "node:url";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4361";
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
  async function request(path, { method = "GET", form } = {}) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: "manual",
      headers: {
        Cookie: cookieHeader(),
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

function strip(html, email) {
  return decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replaceAll(email, "<EMAIL>")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

const CONTROL_ATTRS = [
  "name",
  "type",
  "value",
  "checked",
  "selected",
  "required",
  "action",
  "method",
  "min",
  "max",
  "step",
];

function parseAttrs(source) {
  const attrs = new Map();
  const re = /([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  for (const m of source.matchAll(re)) attrs.set(m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? ""));
  return attrs;
}

function controls(html, email) {
  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const lines = [];
  // Radix checkboxes render <button role="checkbox" ...> plus a bubbled hidden <input>; both are listed as found.
  const re = /<(input|select|option|button|textarea|form)\b([^>]*)>/gi;
  for (const m of body.matchAll(re)) {
    const attrs = parseAttrs(m[2]);
    const parts = [m[1].toLowerCase()];
    for (const key of CONTROL_ATTRS) {
      if (attrs.has(key)) parts.push(`${key}=${JSON.stringify(attrs.get(key).replaceAll(email, "<EMAIL>"))}`);
    }
    lines.push(parts.join(" "));
  }
  return lines.join("\n") + "\n";
}

const profileEmpty = { page: "/profile" };
const states = [
  { name: "p1-empty", ...profileEmpty },
  {
    name: "p2-filled",
    page: "/profile",
    profile: { weight: "82.5", goal_weight: "75", dietary_exclusions: ["vegetarian", "gluten_free"], doctor: true },
  },
  { name: "p3-success", page: "/profile?success=1" },
  { name: "p4-error-save", page: "/profile?error=save_failed" },
  { name: "p5-error-field", page: "/profile?error=weight_format" },
  { name: "p6-delete-confirm", page: "/profile?delete_error=confirm_delete" },
  { name: "p7-delete-failed", page: "/profile?delete_error=account_delete_failed" },
  { name: "t1-no-dose", page: "/taper" },
  { name: "t2-latest-dose", page: "/taper", dose: true },
  { name: "t3-drug", page: "/taper?drug=mounjaro" },
  { name: "t4-schedule", page: "/taper?drug=ozempic&dose=1" },
  { name: "t5-long", page: "/taper?drug=mounjaro&dose=15" },
  { name: "t6-decimal", page: "/taper?drug=wegovy&dose=1.7" },
  { name: "t7-bad-drug", page: "/taper?drug=bogus" },
  { name: "t8-bad-dose", page: "/taper?drug=wegovy&dose=9" },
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
    must(
      "signup",
      await request("/api/auth/signup", { method: "POST", form: { email, password } }),
      "/auth/confirm-email",
    );
    must("signin", await request("/api/auth/signin", { method: "POST", form: { email, password } }), "/");
    signedIn = true;
    if (state.profile) {
      const body = new URLSearchParams({ weight: state.profile.weight, goal_weight: state.profile.goal_weight });
      for (const value of state.profile.dietary_exclusions) body.append("dietary_exclusions", value);
      if (state.profile.doctor) body.append("doctor_advised_different_protein", "1");
      must("profile", await request("/api/profile", { method: "POST", form: body }), "/profile?success=1");
    }
    if (state.dose) {
      must(
        "dose",
        await request("/api/doses", { method: "POST", form: { drug: "ozempic", dose_date: todayWarsaw } }),
        "/dashboard?success=1",
      );
    }
    const page = await request(state.page);
    if (page.status !== 200) throw new Error(`${state.name}: ${state.page} -> ${page.status}`);
    writeFileSync(join(outDir, `${state.name}.txt`), strip(page.body, email) + "\n");
    writeFileSync(join(outDir, `${state.name}.controls.txt`), controls(page.body, email));
    if (saveHtml) writeFileSync(join(outDir, `${state.name}.html`), page.body.replaceAll(email, "<EMAIL>"));
    console.log(`captured ${state.name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${state.name}: ${error.message}`);
  } finally {
    if (signedIn) {
      const deleted = await request("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } });
      const ok = deleted.location.startsWith("/?deleted=1");
      console.log(
        `  delete ${state.name}: ${ok ? "ok (/?deleted=1)" : `FAILED ${deleted.status} ${deleted.location}`}`,
      );
      if (!ok) failed++;
    }
  }
}
process.exit(failed ? 1 : 0);
