// Smoke test: proves the built app, the Cloudflare adapter and the Supabase auth flow (including account deletion) still work together.
// Account deletion needs SUPABASE_SERVICE_ROLE_KEY on the server under test.
// Zero dependencies on purpose. Run against a live server: BASE_URL=http://localhost:4321 node scripts/smoke.mjs
// Local Supabase only: assertLocalSupabase exits with code 2 before any request unless BASE_URL and every
// SUPABASE_URL (environment, .dev.vars, .env) are local (test-plan §7).
import { assertLocalSupabase } from "./assert-local-supabase.mjs";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
assertLocalSupabase({ baseUrl: BASE_URL });
// A real, non-reserved domain: GoTrue's email check may reject the IETF-reserved example.com (RFC 2606).
const email = `smoke-${Date.now()}@gmail.com`;
const password = "Smoke-Test-Passw0rd!";
const jar = new Map();

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(response) {
  for (const raw of response.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    const expired = attrs.some((a) => /max-age=0/i.test(a.trim()));
    if (expired) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}

// anonymous: send no cookies and store none (the doctor opening a share link has no session).
async function request(path, { method = "GET", form, anonymous = false } = {}) {
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    headers: {
      ...(anonymous ? {} : { Cookie: cookieHeader() }),
      Origin: BASE_URL,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  if (!anonymous) storeCookies(response);
  return {
    status: response.status,
    headers: response.headers,
    location: response.headers.get("location") ?? "",
    contentType: response.headers.get("content-type") ?? "",
    contentDisposition: response.headers.get("content-disposition") ?? "",
    body: await response.text(),
  };
}

// The server counts cycle days from the Warsaw calendar date, so derive dose dates from it, not from UTC,
// and subtract whole calendar days (as cycle.ts addDays does) so a DST change cannot shift the day.
function warsawDateDaysAgo(days) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
  return new Date(Date.parse(today) - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Required notice on the summary page (MEAL_PLAN_DISCLAIMER in src/lib/services/mealplan.ts); smoke has no TS imports.
const MEAL_PLAN_DISCLAIMER_HEADING = "Tylko informacyjnie — to nie jest porada medyczna.";
const MEAL_PLAN_DISCLAIMER_BODY_START = "nie zastępuje porady dietetyka ani lekarza";

// Share token captured from the created-link page; read by the anonymous steps below.
let shareToken = "";
let shareToken2 = "";
let shareIdToEnd = "";

function tamper(token) {
  return token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
}

// Delete ids of the history rows, newest first; read by the delete steps below.
let deleteIds = [];

function captureDeleteIds(body) {
  deleteIds = [...body.matchAll(/action="\/api\/doses\/delete"[\s\S]*?name="dose_id" value="([0-9a-f-]{36})"/g)].map(
    (match) => match[1],
  );
}

// Delete ids of the weight rows, newest first; read by the weight delete step below.
let weightIds = [];

function captureWeightIds(body) {
  weightIds = [
    ...body.matchAll(/action="\/api\/weights\/delete"[\s\S]*?name="weight_id" value="([0-9a-f-]{36})"/g),
  ].map((match) => match[1]);
}

// Visible text of a page: tags stripped, entities for nbsp decoded, whitespace collapsed. Label/value pairs
// rendered as separate elements (<b>Waga:</b> <span>82,5 kg</span>) then compare like the reader sees them.
function pageText(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// "checked" / "unchecked" for the dashboard's nausea checkbox, null when it is not rendered (no plan shown).
function nauseaCheckbox(body) {
  const input = body.match(/<input[^>]*name="nausea"[^>]*>/)?.[0];
  if (!input) return null;
  return /\schecked(\s|=|>|\/)/.test(input) ? "checked" : "unchecked";
}

const steps = [
  ["home renders", () => request("/"), { status: 200 }],
  ["dashboard redirects anonymous user", () => request("/dashboard"), { status: 302, location: "/auth/signin" }],
  ["summary redirects anonymous user", () => request("/summary"), { status: 302, location: "/auth/signin" }],
  ["timeline redirects anonymous user", () => request("/timeline"), { status: 302, location: "/auth/signin" }],
  [
    "summary export redirects anonymous user",
    () => request("/api/summary/export"),
    { status: 302, location: "/auth/signin" },
  ],
  [
    "signup creates account",
    () => request("/api/auth/signup", { method: "POST", form: { email, password } }),
    { status: 302, location: "/auth/confirm-email" },
  ],
  [
    "signup rejects existing email",
    () => request("/api/auth/signup", { method: "POST", form: { email, password } }),
    { status: 302, location: "/auth/signup?error=email_taken" },
  ],
  [
    "signin rejects wrong password",
    () => request("/api/auth/signin", { method: "POST", form: { email, password: "wrong" } }),
    { status: 302, location: "/auth/signin?error=invalid_credentials" },
  ],
  [
    "signin page shows Polish error",
    () => request("/auth/signin?error=invalid_credentials"),
    { status: 200, bodyIncludes: "Nieprawidłowy adres e-mail lub hasło." },
  ],
  [
    "signin page hides raw query text",
    () => request("/auth/signin?error=Invalid%20login%20credentials"),
    { status: 200, bodyIncludes: "Coś poszło nie tak. Spróbuj ponownie.", bodyExcludes: "Invalid login credentials" },
  ],
  [
    "signin accepts correct password",
    () => request("/api/auth/signin", { method: "POST", form: { email, password } }),
    { status: 302, location: "/" },
  ],
  [
    "dashboard renders for signed-in user",
    () => request("/dashboard"),
    { status: 200, bodyIncludes: "Nie masz jeszcze zapisanych dawek." },
  ],
  [
    "log an older Mounjaro dose",
    () => request("/api/doses", { method: "POST", form: { drug: "mounjaro", dose_date: warsawDateDaysAgo(20) } }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "log a newer Ozempic dose",
    () => request("/api/doses", { method: "POST", form: { drug: "ozempic", dose_date: warsawDateDaysAgo(3) } }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "save the profile weight so the dashboard shows a plan",
    () => request("/api/profile", { method: "POST", form: { weight: "82.5", goal_weight: "" } }),
    { status: 302, location: "/profile?success=1" },
  ],
  [
    "nausea checkbox starts unchecked",
    () => request("/dashboard"),
    { status: 200, check: (actual) => nauseaCheckbox(actual.body) === "unchecked" },
  ],
  [
    "save nausea for today",
    () => request("/api/nausea", { method: "POST", form: { nausea: "1" } }),
    { status: 302, location: "/dashboard?success=nausea_saved" },
  ],
  [
    "dashboard shows the nausea checkbox checked",
    () => request("/dashboard?success=nausea_saved"),
    {
      status: 200,
      bodyIncludes: "Zapisano nudności na dziś.",
      check: (actual) => nauseaCheckbox(actual.body) === "checked",
    },
  ],
  [
    "dose history shows nausea counts per dose",
    () => request("/dashboard"),
    {
      status: 200,
      bodyIncludes: "Nudności: 1 dzień po dawce",
      check: (actual) => actual.body.includes("Brak zapisanych nudności po dawce"),
    },
  ],
  [
    "summary lists doses, nausea count and nausea day",
    () => request("/summary"),
    {
      status: 200,
      bodyIncludes: MEAL_PLAN_DISCLAIMER_HEADING,
      check: (actual) =>
        actual.body.includes(MEAL_PLAN_DISCLAIMER_BODY_START) &&
        actual.body.includes("Mounjaro") &&
        actual.body.includes("Ozempic") &&
        actual.body.includes("Nudności: 1 dzień po dawce") &&
        actual.body.includes(`datetime="${warsawDateDaysAgo(0)}"`),
    },
  ],
  [
    "summary export lists doses and the nausea day",
    () => request("/api/summary/export"),
    {
      status: 200,
      check: (actual) =>
        actual.contentType.startsWith("text/csv") &&
        actual.contentDisposition.includes("attachment") &&
        actual.contentDisposition.includes(".csv") &&
        actual.body.includes("rodzaj;data;lek;waga_kg") &&
        actual.body.includes("dawka;") &&
        actual.body.includes("Mounjaro") &&
        actual.body.includes("Ozempic") &&
        actual.body.includes(`nudności;${warsawDateDaysAgo(0)}`),
    },
  ],
  [
    "timeline lists doses and the nausea day",
    () => request("/timeline"),
    {
      status: 200,
      bodyIncludes: "Oś czasu",
      check: (actual) =>
        pageText(actual.body).includes("Dawka: Mounjaro") &&
        actual.body.includes("Dzień z nudnościami") &&
        actual.body.includes(`datetime="${warsawDateDaysAgo(0)}"`),
    },
  ],
  [
    "clear nausea for today",
    () => request("/api/nausea", { method: "POST", form: {} }),
    { status: 302, location: "/dashboard?success=nausea_cleared" },
  ],
  [
    "dashboard shows the nausea checkbox unchecked again",
    () => request("/dashboard?success=nausea_cleared"),
    {
      status: 200,
      bodyIncludes: "Usunięto nudności z dzisiaj.",
      check: (actual) => nauseaCheckbox(actual.body) === "unchecked",
    },
  ],
  [
    "history rows offer delete and keep their edit forms",
    async () => {
      const actual = await request("/dashboard");
      captureDeleteIds(actual.body);
      return actual;
    },
    {
      status: 200,
      bodyIncludes: "Dzień 4 / 7",
      check: (actual) => deleteIds.length === 2 && actual.body.split('action="/api/doses/update"').length - 1 === 3,
    },
  ],
  [
    "delete the newest dose",
    () => request("/api/doses/delete", { method: "POST", form: { dose_id: deleteIds[0] } }),
    { status: 302, location: "/dashboard?success=dose_deleted" },
  ],
  [
    "dashboard follows the remaining older dose",
    async () => {
      const actual = await request("/dashboard?success=dose_deleted");
      captureDeleteIds(actual.body);
      return actual;
    },
    {
      status: 200,
      bodyIncludes: "Usunięto dawkę.",
      check: (actual) =>
        actual.body.includes("Usuń dawkę: Mounjaro") &&
        !actual.body.includes("Usuń dawkę: Ozempic") &&
        actual.body.includes("Dzień 21 od ostatniej dawki") &&
        deleteIds.length === 1,
    },
  ],
  [
    "delete the last dose",
    () => request("/api/doses/delete", { method: "POST", form: { dose_id: deleteIds[0] } }),
    { status: 302, location: "/dashboard?success=dose_deleted" },
  ],
  [
    "dashboard shows the empty state after the last delete",
    () => request("/dashboard?success=dose_deleted"),
    {
      status: 200,
      bodyIncludes: "Nie masz jeszcze zapisanych dawek.",
      check: (actual) => actual.body.includes("Zapisz dawkę") && !actual.body.includes("Usuń dawkę:"),
    },
  ],
  [
    "weight page renders for signed-in user",
    () => request("/weight"),
    { status: 200, bodyIncludes: "Nie masz jeszcze zapisanych pomiarów." },
  ],
  [
    "log a weight entry",
    () => request("/api/weights", { method: "POST", form: { entry_date: warsawDateDaysAgo(1), weight: "82.5" } }),
    { status: 302, location: "/weight?success=weight_saved" },
  ],
  [
    "weight page lists the entry",
    async () => {
      const actual = await request("/weight?success=weight_saved");
      captureWeightIds(actual.body);
      return actual;
    },
    {
      status: 200,
      bodyIncludes: "Zapisano pomiar.",
      check: (actual) =>
        actual.body.includes("82,5") && actual.body.includes("pierwszy wpis") && weightIds.length === 1,
    },
  ],
  ["summary lists the weight entry", () => request("/summary"), { status: 200, bodyIncludes: "82,5" }],
  [
    "share link without consent is refused",
    () => request("/summary/share", { method: "POST", form: { lifetime_days: "7" } }),
    { status: 302, location: "/summary?error=share_consent_required" },
  ],
  [
    "share link is created and shown once",
    async () => {
      const actual = await request("/summary/share", { method: "POST", form: { lifetime_days: "7", consent: "1" } });
      shareToken = actual.body.match(/\/shared\/([A-Za-z0-9_-]{43})/)?.[1] ?? "";
      return actual;
    },
    {
      status: 200,
      bodyIncludes: "/shared/",
      check: (actual) => shareToken.length === 43 && actual.headers.get("cache-control") === "no-store",
    },
  ],
  [
    "shared summary opens without a session",
    () => request(`/shared/${shareToken}`, { anonymous: true }),
    {
      status: 200,
      bodyIncludes: "82,5",
      bodyExcludes: email,
      check: (actual) =>
        actual.body.includes(MEAL_PLAN_DISCLAIMER_HEADING) &&
        actual.headers.get("x-robots-tag") === "noindex, nofollow" &&
        actual.headers.get("cache-control") === "no-store" &&
        actual.headers.get("referrer-policy") === "no-referrer",
    },
  ],
  [
    "shared summary refuses a tampered token",
    () => request(`/shared/${tamper(shareToken)}`, { anonymous: true }),
    { status: 404, check: (actual) => actual.headers.get("x-robots-tag") === "noindex, nofollow" },
  ],
  [
    "second share link is created",
    async () => {
      const actual = await request("/summary/share", { method: "POST", form: { lifetime_days: "7", consent: "1" } });
      shareToken2 = actual.body.match(/\/shared\/([A-Za-z0-9_-]{43})/)?.[1] ?? "";
      return actual;
    },
    { status: 200, check: () => shareToken2.length === 43 && shareToken2 !== shareToken },
  ],
  [
    "summary lists both active links without a URL",
    async () => {
      const actual = await request("/summary");
      // Newest first: the first link is the last row of the list.
      const ids = [...actual.body.matchAll(/name="share_id"\s+value="([0-9a-f-]{36})"/g)].map((m) => m[1]);
      shareIdToEnd = ids.at(-1) ?? "";
      actual.shareRows = ids.length;
      return actual;
    },
    {
      status: 200,
      bodyIncludes: "Aktywne linki",
      check: (actual) =>
        actual.shareRows === 2 &&
        shareIdToEnd !== "" &&
        !actual.body.includes(shareToken) &&
        !actual.body.includes(shareToken2),
    },
  ],
  [
    "the first share link is ended",
    () => request("/api/summary/shares/revoke", { method: "POST", form: { share_id: shareIdToEnd } }),
    { status: 302, location: "/summary?success=share_revoked" },
  ],
  [
    "the ended share link answers 404 at once",
    () => request(`/shared/${shareToken}`, { anonymous: true }),
    { status: 404, check: (actual) => actual.headers.get("cache-control") === "no-store" },
  ],
  [
    "the other share link still works",
    () => request(`/shared/${shareToken2}`, { anonymous: true }),
    { status: 200, bodyIncludes: "82,5" },
  ],
  [
    "timeline lists the weight entry",
    () => request("/timeline"),
    { status: 200, check: (actual) => pageText(actual.body).includes("Waga: 82,5 kg") },
  ],
  [
    "summary export lists the weight entry",
    () => request("/api/summary/export"),
    { status: 200, bodyIncludes: `waga;${warsawDateDaysAgo(1)};;82,5` },
  ],
  [
    "duplicate weight date is refused",
    () => request("/api/weights", { method: "POST", form: { entry_date: warsawDateDaysAgo(1), weight: "81.0" } }),
    { status: 302, location: "/weight?error=weight_duplicate" },
  ],
  [
    "delete the weight entry",
    () => request("/api/weights/delete", { method: "POST", form: { weight_id: weightIds[0] } }),
    { status: 302, location: "/weight?success=weight_deleted" },
  ],
  [
    "weight page shows the empty state after delete",
    () => request("/weight?success=weight_deleted"),
    { status: 200, bodyIncludes: "Nie masz jeszcze zapisanych pomiarów." },
  ],
  ["signout clears session", () => request("/api/auth/signout", { method: "POST" }), { status: 302, location: "/" }],
  ["dashboard redirects after signout", () => request("/dashboard"), { status: 302, location: "/auth/signin" }],
  [
    "signin again before deleting the account",
    () => request("/api/auth/signin", { method: "POST", form: { email, password } }),
    { status: 302, location: "/" },
  ],
  [
    "account deletion removes the account",
    () => request("/api/account/delete", { method: "POST", form: { confirm: "DELETE" } }),
    { status: 302, location: "/?deleted=1" },
  ],
  [
    "shared summary is gone after account deletion",
    () => request(`/shared/${shareToken2}`, { anonymous: true }),
    { status: 404, bodyExcludes: "82,5" },
  ],
  [
    "signin is rejected after account deletion",
    () => request("/api/auth/signin", { method: "POST", form: { email, password } }),
    { status: 302, location: "/auth/signin?error=invalid_credentials" },
  ],
];

let failed = 0;
for (const [name, run, expected] of steps) {
  const actual = await run();
  const ok =
    actual.status === expected.status &&
    (expected.location === undefined || actual.location.startsWith(expected.location)) &&
    (expected.bodyIncludes === undefined || actual.body.includes(expected.bodyIncludes)) &&
    (expected.bodyExcludes === undefined || !actual.body.includes(expected.bodyExcludes)) &&
    (expected.check === undefined || expected.check(actual));
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}  -> ${actual.status} ${actual.location}`);
  if (!ok) {
    failed++;
    console.log(`      expected ${expected.status} ${expected.location ?? ""}`);
  }
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll smoke steps passed");
process.exit(failed ? 1 : 0);
