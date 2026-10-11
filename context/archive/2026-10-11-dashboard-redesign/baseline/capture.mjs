// Captures the stripped text of /dashboard in 12 states so wording can be diffed before/after the redesign.
// Local Supabase only. Usage: BASE_URL=http://localhost:4321 node capture.mjs <out-dir> [--html]
// Each state uses a fresh synthetic account that is deleted again via /api/account/delete.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
const outDir = process.argv[2];
const saveHtml = process.argv.includes("--html");
if (!outDir) throw new Error("usage: node capture.mjs <out-dir> [--html]");
mkdirSync(outDir, { recursive: true });

const password = "Capture-Test-Passw0rd!";

const todayWarsaw = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
function daysAgo(n) {
  const d = new Date(Date.parse(todayWarsaw));
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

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
      body: form ? new URLSearchParams(form).toString() : undefined,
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

function strip(html, email) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replaceAll(email, "<EMAIL>")
    .replace(/\s+/g, " ")
    .trim();
}

const decode = (s) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#39;", "'");

const states = [
  { name: "1-no-weight-no-dose" },
  { name: "2-weight-dose", weight: "82.5", dose: 0 },
  { name: "3-nausea", weight: "82.5", dose: 0, query: "?nausea=1" },
  { name: "4-success", weight: "82.5", dose: 0, query: "?success=1" },
  { name: "5-error", weight: "82.5", dose: 0, query: "?error=save_failed" },
  { name: "6-weight-no-dose", weight: "82.5" },
  { name: "7-dose-no-weight", dose: 0 },
  { name: "8-due-today", weight: "82.5", dose: 7 },
  { name: "9-overdue", weight: "82.5", dose: 9 },
  { name: "10-missed-long-gap", weight: "82.5", dose: 30 },
  { name: "11-withheld-low-weight", weight: "45", dose: 0 },
  { name: "12-withheld-doctor", weight: "82.5", dose: 0, doctor: true },
];

let failed = 0;
for (const [index, state] of states.entries()) {
  const request = makeSession();
  const email = `capture-${Date.now()}-${index}@example.com`;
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
    if (state.weight) {
      const form = { weight: state.weight, goal_weight: "" };
      if (state.doctor) form.doctor_advised_different_protein = "1";
      must("profile", await request("/api/profile", { method: "POST", form }), "/profile?success=1");
    }
    if (state.dose !== undefined) {
      must(
        "dose",
        await request("/api/doses", { method: "POST", form: { drug: "ozempic", dose_date: daysAgo(state.dose) } }),
        "/dashboard?success=1",
      );
    }
    const page = await request("/dashboard" + (state.query ?? ""));
    if (page.status !== 200) throw new Error(`${state.name}: dashboard -> ${page.status}`);
    writeFileSync(join(outDir, `${state.name}.txt`), decode(strip(page.body, email)) + "\n");
    if (saveHtml) writeFileSync(join(outDir, `${state.name}.html`), page.body.replaceAll(email, "<EMAIL>"));
    console.log(`captured ${state.name}`);
  } catch (error) {
    failed++;
    console.log(`FAIL ${state.name}: ${error.message}`);
  } finally {
    await request("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } });
  }
}
process.exit(failed ? 1 : 0);
