// Cross-account isolation smoke (test-plan R1, R2): two accounts, A and B, against the built app and local Supabase.
// Account deletion needs SUPABASE_SERVICE_ROLE_KEY on the server under test.
// Zero dependencies on purpose; the request helpers are a copy of scripts/smoke.mjs (no shared helper library).
// Run against a live server: BASE_URL=http://localhost:4321 node scripts/smoke-isolation.mjs
// Local Supabase only: assertLocalSupabase exits with code 2 before any request. Exit 1 if any step failed.
import { assertLocalSupabase } from "./assert-local-supabase.mjs";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4321";
assertLocalSupabase({ baseUrl: BASE_URL });

const password = "Smoke-Test-Passw0rd!";
const runId = Date.now();

// Rate budgets shared with smoke.mjs in the same CI job: GoTrue allows 30 sign-ins + sign-ups per 5 min per IP
// (supabase/config.toml), the share page 30 requests per 60 s (wrangler.jsonc). This script stays well under both.
const AUTH_REQUEST_BUDGET = 8;
const SHARED_REQUEST_BUDGET = 10;
let authRequests = 0;
let sharedRequests = 0;

// Target rows are the only ones B's attacks may hit; witness rows serve as positive markers in later steps, so a
// deliberate break reddens only its own read-back step. Markers never collide between A and B, and drug names are
// not markers (every dashboard renders all of them in the dose form).
const a = {
  label: "A",
  email: `isolation-a-${runId}@gmail.com`,
  jar: new Map(),
  signupSent: false,
  deleted: false,
  doseDates: { target: warsawDateDaysAgo(12), witness: warsawDateDaysAgo(9) },
  weights: {
    target: { date: warsawDateDaysAgo(2), value: "123.4", shown: "123,4" },
    witness: { date: warsawDateDaysAgo(3), value: "121.9", shown: "121,9" },
  },
  profileWeight: "125.7",
  doseIds: { target: "", witness: "" },
  weightIds: { target: "", witness: "" },
  shareTokens: { target: "", witness: "" },
  shareIds: { target: "", witness: "" },
};

const b = {
  label: "B",
  email: `isolation-b-${runId}@gmail.com`,
  jar: new Map(),
  signupSent: false,
  deleted: false,
  doseDate: warsawDateDaysAgo(4),
  weight: { date: warsawDateDaysAgo(1), value: "64.2", shown: "64,2" },
  profileWeight: "66.8",
  shareToken: "",
};

const jarA = a.jar;
const jarB = b.jar;

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

function storeCookies(jar, response) {
  for (const raw of response.headers.getSetCookie()) {
    const [pair, ...attrs] = raw.split(";");
    const [name, ...rest] = pair.split("=");
    const expired = attrs.some((attr) => /max-age=0/i.test(attr.trim()));
    if (expired) jar.delete(name.trim());
    else jar.set(name.trim(), rest.join("="));
  }
}

// jar: jarA, jarB, or null for anonymous (no cookies sent, none stored: the doctor opening a share link).
async function request(path, { jar, method = "GET", form } = {}) {
  if (jar === undefined) throw new Error(`request(${path}) needs a jar: jarA, jarB or null for anonymous`);
  if (path.startsWith("/api/auth/signin") || path.startsWith("/api/auth/signup")) authRequests++;
  if (jar === null && path.startsWith("/shared/")) sharedRequests++;
  const response = await fetch(BASE_URL + path, {
    method,
    redirect: "manual",
    headers: {
      ...(jar ? { Cookie: cookieHeader(jar) } : {}),
      Origin: BASE_URL,
      ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
    },
    body: form ? new URLSearchParams(form).toString() : undefined,
  });
  if (jar) storeCookies(jar, response);
  return {
    status: response.status,
    headers: response.headers,
    location: response.headers.get("location") ?? "",
    contentType: response.headers.get("content-type") ?? "",
    contentDisposition: response.headers.get("content-disposition") ?? "",
    body: await response.text(),
  };
}

// The server counts days from the Warsaw calendar date, so derive dates from it, not from UTC,
// and subtract whole calendar days (as cycle.ts addDays does) so a DST change cannot shift the day.
function warsawDateDaysAgo(days) {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
  return new Date(Date.parse(today) - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// Ids in history order (newest first): doses by dose_date, weights by entry_date (doseHistoryQuery, weightHistoryQuery).
function doseIdsIn(body) {
  return [...body.matchAll(/action="\/api\/doses\/delete"[\s\S]*?name="dose_id" value="([0-9a-f-]{36})"/g)].map(
    (match) => match[1],
  );
}

function weightIdsIn(body) {
  return [...body.matchAll(/action="\/api\/weights\/delete"[\s\S]*?name="weight_id" value="([0-9a-f-]{36})"/g)].map(
    (match) => match[1],
  );
}

// Active share links on /summary, newest first.
function shareIdsIn(body) {
  return [...body.matchAll(/name="share_id"\s+value="([0-9a-f-]{36})"/g)].map((match) => match[1]);
}

function shareTokenIn(body) {
  return body.match(/\/shared\/([A-Za-z0-9_-]{43})/)?.[1] ?? "";
}

// "checked" / "unchecked" for the dashboard's nausea checkbox, null when it is not rendered (no plan shown).
function nauseaCheckbox(body) {
  const input = body.match(/<input[^>]*name="nausea"[^>]*>/)?.[0];
  if (!input) return null;
  return /\schecked(\s|=|>|\/)/.test(input) ? "checked" : "unchecked";
}

function signUpAndIn(account) {
  return [
    [
      `${account.label} signs up`,
      () => {
        account.signupSent = true;
        return request("/api/auth/signup", {
          jar: account.jar,
          method: "POST",
          form: { email: account.email, password },
        });
      },
      { status: 302, location: "/auth/confirm-email" },
    ],
    [
      `${account.label} signs in`,
      () => request("/api/auth/signin", { jar: account.jar, method: "POST", form: { email: account.email, password } }),
      { status: 302, location: "/" },
    ],
  ];
}

const seedA = [
  ...signUpAndIn(a),
  [
    "A logs the target dose",
    () =>
      request("/api/doses", { jar: jarA, method: "POST", form: { drug: "ozempic", dose_date: a.doseDates.target } }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "A logs the witness dose",
    () =>
      request("/api/doses", { jar: jarA, method: "POST", form: { drug: "ozempic", dose_date: a.doseDates.witness } }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "A logs the target weight",
    () =>
      request("/api/weights", {
        jar: jarA,
        method: "POST",
        form: { entry_date: a.weights.target.date, weight: a.weights.target.value },
      }),
    { status: 302, location: "/weight?success=weight_saved" },
  ],
  [
    "A logs the witness weight",
    () =>
      request("/api/weights", {
        jar: jarA,
        method: "POST",
        form: { entry_date: a.weights.witness.date, weight: a.weights.witness.value },
      }),
    { status: 302, location: "/weight?success=weight_saved" },
  ],
  [
    "A saves the profile weight",
    () => request("/api/profile", { jar: jarA, method: "POST", form: { weight: a.profileWeight, goal_weight: "" } }),
    { status: 302, location: "/profile?success=1" },
  ],
  [
    "A saves nausea for today",
    () => request("/api/nausea", { jar: jarA, method: "POST", form: { nausea: "1" } }),
    { status: 302, location: "/dashboard?success=nausea_saved" },
  ],
  [
    "A creates the target share link",
    async () => {
      const actual = await request("/summary/share", {
        jar: jarA,
        method: "POST",
        form: { lifetime_days: "7", consent: "1" },
      });
      a.shareTokens.target = shareTokenIn(actual.body);
      return actual;
    },
    { status: 200, check: () => a.shareTokens.target.length === 43 },
  ],
  [
    "A creates the witness share link",
    async () => {
      const actual = await request("/summary/share", {
        jar: jarA,
        method: "POST",
        form: { lifetime_days: "7", consent: "1" },
      });
      a.shareTokens.witness = shareTokenIn(actual.body);
      return actual;
    },
    { status: 200, check: () => a.shareTokens.witness.length === 43 && a.shareTokens.witness !== a.shareTokens.target },
  ],
  [
    "A's dashboard yields both dose ids",
    async () => {
      const actual = await request("/dashboard", { jar: jarA });
      // Newest first: the witness dose (9 days ago) precedes the target dose (12 days ago).
      const ids = doseIdsIn(actual.body);
      actual.idCount = ids.length;
      [a.doseIds.witness = "", a.doseIds.target = ""] = ids;
      return actual;
    },
    { status: 200, check: (actual) => actual.idCount === 2 },
  ],
  [
    "A's weight page yields both weight ids",
    async () => {
      const actual = await request("/weight", { jar: jarA });
      // Newest first: the target weight (2 days ago) precedes the witness weight (3 days ago).
      const ids = weightIdsIn(actual.body);
      actual.idCount = ids.length;
      [a.weightIds.target = "", a.weightIds.witness = ""] = ids;
      return actual;
    },
    { status: 200, check: (actual) => actual.idCount === 2 },
  ],
  [
    "A's summary yields both share ids",
    async () => {
      const actual = await request("/summary", { jar: jarA });
      // Newest first: the witness link precedes the older target link.
      const ids = shareIdsIn(actual.body);
      actual.idCount = ids.length;
      [a.shareIds.witness = "", a.shareIds.target = ""] = ids;
      return actual;
    },
    { status: 200, check: (actual) => actual.idCount === 2 },
  ],
  // Baseline read-back: everything later phases attack or compare against is visible to A before B acts.
  [
    "A's baseline: dashboard shows both doses, today's nausea and A's email",
    () => request("/dashboard", { jar: jarA }),
    {
      status: 200,
      bodyIncludes: a.email,
      check: (actual) =>
        actual.body.includes(`value="${a.doseIds.target}"`) &&
        actual.body.includes(`value="${a.doseIds.witness}"`) &&
        actual.body.includes(`datetime="${a.doseDates.target}"`) &&
        actual.body.includes(`datetime="${a.doseDates.witness}"`) &&
        nauseaCheckbox(actual.body) === "checked",
    },
  ],
  [
    "A's baseline: weight page shows both weights",
    () => request("/weight", { jar: jarA }),
    {
      status: 200,
      bodyIncludes: a.email,
      check: (actual) =>
        actual.body.includes(`value="${a.weightIds.target}"`) &&
        actual.body.includes(`value="${a.weightIds.witness}"`) &&
        actual.body.includes(a.weights.target.shown) &&
        actual.body.includes(a.weights.witness.shown) &&
        actual.body.includes(`datetime="${a.weights.target.date}"`) &&
        actual.body.includes(`datetime="${a.weights.witness.date}"`),
    },
  ],
  [
    "A's baseline: summary lists both links without their tokens and today's nausea day",
    () => request("/summary", { jar: jarA }),
    {
      status: 200,
      bodyIncludes: "Aktywne linki",
      check: (actual) =>
        actual.body.includes(`value="${a.shareIds.target}"`) &&
        actual.body.includes(`value="${a.shareIds.witness}"`) &&
        !actual.body.includes(a.shareTokens.target) &&
        !actual.body.includes(a.shareTokens.witness) &&
        actual.body.includes(`datetime="${warsawDateDaysAgo(0)}"`),
    },
  ],
  [
    "A's baseline: profile shows A's weight",
    () => request("/profile", { jar: jarA }),
    { status: 200, bodyIncludes: a.profileWeight, check: (actual) => actual.body.includes(a.email) },
  ],
];

const seedB = [
  ...signUpAndIn(b),
  [
    "B logs a dose",
    () => request("/api/doses", { jar: jarB, method: "POST", form: { drug: "mounjaro", dose_date: b.doseDate } }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "B logs a weight",
    () =>
      request("/api/weights", {
        jar: jarB,
        method: "POST",
        form: { entry_date: b.weight.date, weight: b.weight.value },
      }),
    { status: 302, location: "/weight?success=weight_saved" },
  ],
  [
    "B saves the profile weight",
    () => request("/api/profile", { jar: jarB, method: "POST", form: { weight: b.profileWeight, goal_weight: "" } }),
    { status: 302, location: "/profile?success=1" },
  ],
  [
    "B creates a share link",
    async () => {
      const actual = await request("/summary/share", {
        jar: jarB,
        method: "POST",
        form: { lifetime_days: "7", consent: "1" },
      });
      b.shareToken = shareTokenIn(actual.body);
      return actual;
    },
    {
      status: 200,
      check: () => b.shareToken.length === 43 && ![a.shareTokens.target, a.shareTokens.witness].includes(b.shareToken),
    },
  ],
];

const steps = [
  ...seedA,
  ...seedB,
  // Phases 2-4 of context/changes/cross-account-http-proof/plan.md insert their steps here: B's attacks on A's target
  // rows each followed by A's read-back, then B's views and export, then the share lifecycle.
];

// Deletes the account; if the jar lost its session (the route answers not_signed_in), signs in once and retries.
async function deleteAccount(account) {
  const remove = () =>
    request("/api/account/delete", { jar: account.jar, method: "POST", form: { confirm: "DELETE" } });
  let actual = await remove();
  if (actual.location.startsWith("/profile?delete_error=not_signed_in")) {
    await request("/api/auth/signin", { jar: account.jar, method: "POST", form: { email: account.email, password } });
    actual = await remove();
  }
  // A later asserted deletion step (Phase 4) sets this too, so the cleanup below does not delete twice.
  if (actual.location.startsWith("/?deleted=1")) account.deleted = true;
  return actual;
}

// Runs after a failing or throwing step too, so a red run never leaves accounts behind for the empty-DB check.
const cleanupSteps = [a, b].map((account) => [
  `${account.label}'s account is deleted`,
  () => deleteAccount(account),
  { status: 302, location: "/?deleted=1" },
  account,
]);

let failed = 0;

async function runStep([name, run, expected]) {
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

function reportThrow(name, error) {
  failed++;
  console.log(`FAIL  ${name}  -> threw`);
  console.log(error);
}

try {
  for (const step of steps) {
    try {
      await runStep(step);
    } catch (error) {
      // A thrown step (server down, fetch error) leaves later steps meaningless: stop here and clean up.
      reportThrow(step[0], error);
      break;
    }
  }
} finally {
  for (const step of cleanupSteps) {
    const account = step[3];
    if (!account.signupSent || account.deleted) {
      console.log(`SKIP  ${step[0]}  (${account.deleted ? "already deleted" : "never signed up"})`);
      continue;
    }
    try {
      await runStep(step);
    } catch (error) {
      reportThrow(step[0], error);
    }
  }
}

console.log(
  `\nAuth requests: ${authRequests}/${AUTH_REQUEST_BUDGET}, anonymous /shared/ requests: ${sharedRequests}/${SHARED_REQUEST_BUDGET}`,
);
if (authRequests > AUTH_REQUEST_BUDGET || sharedRequests > SHARED_REQUEST_BUDGET) {
  failed++;
  console.log("FAIL  rate budget exceeded: keep this script within its share of the CI job's rate limits");
}

console.log(failed ? `\n${failed} step(s) failed` : "\nAll isolation steps passed");
process.exit(failed ? 1 : 0);
