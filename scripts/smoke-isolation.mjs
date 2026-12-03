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
// The Warsaw calendar date, fixed once per run: every date the script posts or expects is relative to the same day,
// even if the run crosses midnight. (The server still stamps nausea with its own "today", so a run that crosses
// Warsaw midnight can still fail; the window is the run length, a few seconds a day.)
const WARSAW_TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date(runId));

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
  // lifecycle: a third link that only A's own revoke (Phase 4) touches, so a break of B's revoke attack on the target
  // link cannot redden A's revoke step (D6).
  shareTokens: { target: "", witness: "", lifecycle: "" },
  shareIds: { target: "", witness: "", lifecycle: "" },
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
  // Phase 2 posts these: the profile weight B's mass-assignment attempt saves (becomes profileWeight once saved) and
  // the date of B's second dose. Both stay clear of every A marker.
  profileWeightAfterAttack: "66.9",
  extraDoseDate: warsawDateDaysAgo(6),
  shareToken: "",
};

// Values B posts at A's target rows. Each must pass validation (past date, free key, weight in range) so the request
// reaches the owner filter; a validation rejection would prove nothing. None of them is an A or B marker.
const attack = {
  dose: { drug: "wegovy", date: warsawDateDaysAgo(15) },
  weight: { date: warsawDateDaysAgo(8), value: "50.0", shown: "50,0" },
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
  return new Date(Date.parse(WARSAW_TODAY) - days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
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
    "A creates the lifecycle share link",
    async () => {
      const actual = await request("/summary/share", {
        jar: jarA,
        method: "POST",
        form: { lifetime_days: "7", consent: "1" },
      });
      a.shareTokens.lifecycle = shareTokenIn(actual.body);
      return actual;
    },
    {
      status: 200,
      check: () =>
        a.shareTokens.lifecycle.length === 43 &&
        ![a.shareTokens.target, a.shareTokens.witness].includes(a.shareTokens.lifecycle),
    },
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
    "A's summary yields all three share ids",
    async () => {
      const actual = await request("/summary", { jar: jarA });
      // Newest first: lifecycle (created last), then witness, then the oldest, target.
      const ids = shareIdsIn(actual.body);
      actual.idCount = ids.length;
      [a.shareIds.lifecycle = "", a.shareIds.witness = "", a.shareIds.target = ""] = ids;
      return actual;
    },
    { status: 200, check: (actual) => actual.idCount === 3 },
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
    "A's baseline: summary lists all three links without their tokens and today's nausea day",
    () => request("/summary", { jar: jarA }),
    {
      status: 200,
      bodyIncludes: "Aktywne linki",
      check: (actual) =>
        actual.body.includes(`value="${a.shareIds.target}"`) &&
        actual.body.includes(`value="${a.shareIds.witness}"`) &&
        actual.body.includes(`value="${a.shareIds.lifecycle}"`) &&
        !actual.body.includes(a.shareTokens.target) &&
        !actual.body.includes(a.shareTokens.witness) &&
        !actual.body.includes(a.shareTokens.lifecycle) &&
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
      check: () => b.shareToken.length === 43 && !Object.values(a.shareTokens).includes(b.shareToken),
    },
  ],
];

// R1 writes: B aims every write route at A's target rows, and A reads back after each attempt. Each read-back asserts
// only what its own attack could change, and the attacks run update before delete, so a deliberate break of one
// operation (code filter + policy) reddens only that operation's read-back step. Witness rows are never touched.
const attacksOnA = [
  [
    "B tries to edit A's target dose",
    () =>
      request("/api/doses/update", {
        jar: jarB,
        method: "POST",
        form: { dose_id: a.doseIds.target, drug: attack.dose.drug, dose_date: attack.dose.date },
      }),
    { status: 302, location: "/dashboard?error=dose_invalid" },
  ],
  [
    "A's target dose unchanged after B's edit",
    () => request("/dashboard", { jar: jarA }),
    {
      status: 200,
      check: (actual) =>
        actual.body.includes(`value="${a.doseIds.target}"`) &&
        actual.body.includes(`datetime="${a.doseDates.target}"`) &&
        !actual.body.includes(`datetime="${attack.dose.date}"`),
    },
  ],
  [
    "B tries to delete A's target dose",
    () => request("/api/doses/delete", { jar: jarB, method: "POST", form: { dose_id: a.doseIds.target } }),
    // The route checks the row count (route-error-paths): 0 rows for a foreign id answers dose_invalid, never success.
    { status: 302, location: "/dashboard?error=dose_invalid" },
  ],
  [
    "A's target dose unchanged after B's delete",
    () => request("/dashboard", { jar: jarA }),
    { status: 200, check: (actual) => doseIdsIn(actual.body).includes(a.doseIds.target) },
  ],
  [
    "B tries to edit A's target weight",
    () =>
      request("/api/weights/update", {
        jar: jarB,
        method: "POST",
        form: { weight_id: a.weightIds.target, entry_date: attack.weight.date, weight: attack.weight.value },
      }),
    { status: 302, location: "/weight?error=weight_invalid" },
  ],
  [
    "A's target weight unchanged after B's edit",
    () => request("/weight", { jar: jarA }),
    {
      status: 200,
      check: (actual) =>
        actual.body.includes(`value="${a.weightIds.target}"`) &&
        actual.body.includes(a.weights.target.shown) &&
        actual.body.includes(`datetime="${a.weights.target.date}"`) &&
        !actual.body.includes(attack.weight.shown) &&
        !actual.body.includes(`datetime="${attack.weight.date}"`),
    },
  ],
  [
    "B tries to delete A's target weight",
    () => request("/api/weights/delete", { jar: jarB, method: "POST", form: { weight_id: a.weightIds.target } }),
    // As for doses: 0 rows for a foreign id answers weight_invalid, never success.
    { status: 302, location: "/weight?error=weight_invalid" },
  ],
  [
    "A's target weight unchanged after B's delete",
    () => request("/weight", { jar: jarA }),
    { status: 200, check: (actual) => weightIdsIn(actual.body).includes(a.weightIds.target) },
  ],
  [
    "B tries to revoke A's target share link",
    () => request("/api/summary/shares/revoke", { jar: jarB, method: "POST", form: { share_id: a.shareIds.target } }),
    { status: 302, location: "/summary?error=share_not_active" },
  ],
  [
    "A's target share link unchanged after B's revoke",
    async () => {
      // The one anonymous /shared/ request of this phase (budget: SHARED_REQUEST_BUDGET, Phase 4 needs the rest).
      const shared = await request(`/shared/${a.shareTokens.target}`, { jar: null });
      const actual = await request("/summary", { jar: jarA });
      actual.sharedStatus = shared.status;
      return actual;
    },
    {
      status: 200,
      check: (actual) => actual.sharedStatus === 200 && shareIdsIn(actual.body).includes(a.shareIds.target),
    },
  ],
  // Mass assignment. The session never exposes A's auth user id over HTTP, so B cannot post it; A's target dose id
  // stands in as a uuid B has seen. This proves the routes ignore extra id/user_id fields; that RLS `with check`
  // refuses a row written as A is proven in pgTAP (rls_isolation.test.sql), not here.
  [
    "B saves its profile with extra id and user_id fields",
    async () => {
      const actual = await request("/api/profile", {
        jar: jarB,
        method: "POST",
        form: { weight: b.profileWeightAfterAttack, goal_weight: "", id: a.doseIds.target, user_id: a.doseIds.target },
      });
      if (actual.location.startsWith("/profile?success=1")) b.profileWeight = b.profileWeightAfterAttack;
      return actual;
    },
    { status: 302, location: "/profile?success=1" },
  ],
  [
    "A's profile unchanged after B's profile save",
    () => request("/profile", { jar: jarA }),
    {
      status: 200,
      bodyIncludes: a.profileWeight,
      check: (actual) => !actual.body.includes(b.profileWeightAfterAttack),
    },
  ],
  [
    "B's profile shows B's new weight",
    () => request("/profile", { jar: jarB }),
    { status: 200, bodyIncludes: b.profileWeightAfterAttack, check: (actual) => actual.body.includes(b.email) },
  ],
  [
    "B logs a second dose with an extra user_id field",
    () =>
      request("/api/doses", {
        jar: jarB,
        method: "POST",
        form: { drug: "mounjaro", dose_date: b.extraDoseDate, user_id: a.doseIds.target },
      }),
    { status: 302, location: "/dashboard?success=1" },
  ],
  [
    "A's doses unchanged after B's dose with user_id",
    () => request("/dashboard", { jar: jarA }),
    {
      status: 200,
      // No id outside A's two known ones (not "exactly 2": a broken delete above must redden only its own step).
      check: (actual) => {
        const ids = doseIdsIn(actual.body);
        return (
          ids.length > 0 &&
          ids.every((id) => id === a.doseIds.target || id === a.doseIds.witness) &&
          !actual.body.includes(`datetime="${b.extraDoseDate}"`)
        );
      },
    },
  ],
  [
    "B's dashboard holds both of B's doses",
    () => request("/dashboard", { jar: jarB }),
    {
      status: 200,
      check: (actual) => {
        const ids = doseIdsIn(actual.body);
        return (
          ids.length === 2 &&
          !ids.includes(a.doseIds.target) &&
          !ids.includes(a.doseIds.witness) &&
          actual.body.includes(`datetime="${b.extraDoseDate}"`) &&
          actual.body.includes(`datetime="${b.doseDate}"`)
        );
      },
    },
  ],
  [
    "B clears nausea for today",
    // B has no nausea row: the delete matches 0 rows and the route still answers nausea_cleared. This is a deliberate
    // exception to §6.6 ("0 rows is an error"): clearing a toggle is idempotent, and the route takes no id (it filters
    // by the session user and today), so B cannot address A's row at all.
    () => request("/api/nausea", { jar: jarB, method: "POST", form: { nausea: "0" } }),
    { status: 302, location: "/dashboard?success=nausea_cleared" },
  ],
  [
    "A's nausea day unchanged after B's clear",
    () => request("/dashboard", { jar: jarA }),
    { status: 200, check: (actual) => nauseaCheckbox(actual.body) === "checked" },
  ],
];

// Everything of A's that must never reach B, built at run time because the ids are captured during the run. Dates are
// matched only in context (`datetime="…"` in HTML, `dawka;…` / `nudności;…` in the CSV): a bare date string can appear
// legitimately on B's pages (form `max`/`value` defaults). A's nausea day is today, and B's /summary renders
// `<time datetime="<today>">` as its "generated on" line, so today is checked only as `nudności;<today>` in the CSV
// (B has no nausea row). Weights are matched as pl-PL display strings (`123,4`), which no source file or seed contains.
function aLeakMarkers() {
  return [
    a.email,
    a.doseIds.target,
    a.doseIds.witness,
    a.weightIds.target,
    a.weightIds.witness,
    a.shareIds.target,
    a.shareIds.witness,
    a.shareIds.lifecycle,
    `datetime="${a.doseDates.target}"`,
    `datetime="${a.doseDates.witness}"`,
    `dawka;${a.doseDates.target}`,
    `dawka;${a.doseDates.witness}`,
    a.weights.target.shown,
    a.weights.witness.shown,
    a.profileWeight,
    a.profileWeight.replace(".", ","),
    `nudności;${warsawDateDaysAgo(0)}`,
  ];
}

// One step per page: B's own data present (the positive control: a page that renders nothing proves nothing) and
// every A marker absent. `positives` is a function, so values set by earlier steps (b.profileWeight) are read late.
function leakCheck(name, path, positives, { csv = false } = {}) {
  return [
    name,
    async () => {
      const actual = await request(path, { jar: jarB });
      const missing = positives().filter((marker) => !actual.body.includes(marker));
      const leaked = aLeakMarkers().filter((marker) => marker && actual.body.includes(marker));
      actual.markersOk = missing.length === 0 && leaked.length === 0;
      if (!actual.markersOk) actual.detail = `missing B markers: [${missing}], leaked A markers: [${leaked}]`;
      return actual;
    },
    {
      status: 200,
      check: (actual) => actual.markersOk && (!csv || actual.contentType.startsWith("text/csv")),
    },
  ];
}

// R1 reads: every page B can open, and B's export, show B's data and none of A's. The reads rely on RLS alone, except
// the export, which also filters by user_id (summary-export.ts). Drug names are not markers (see the account objects).
const leakChecksB = [
  leakCheck("B's dashboard shows B's data and none of A's", "/dashboard", () => [
    b.email,
    `datetime="${b.doseDate}"`,
    `datetime="${b.extraDoseDate}"`,
    // The protein basis line names the latest logged weight.
    b.weight.shown,
  ]),
  leakCheck("B's timeline shows B's data and none of A's", "/timeline", () => [
    b.email,
    `datetime="${b.doseDate}"`,
    `datetime="${b.extraDoseDate}"`,
    `datetime="${b.weight.date}"`,
    b.weight.shown,
  ]),
  leakCheck("B's summary shows B's data and none of A's", "/summary", () => [
    b.email,
    `datetime="${b.doseDate}"`,
    `datetime="${b.extraDoseDate}"`,
    `datetime="${b.weight.date}"`,
    b.weight.shown,
  ]),
  leakCheck("B's weight page shows B's data and none of A's", "/weight", () => [
    b.email,
    `datetime="${b.weight.date}"`,
    b.weight.shown,
  ]),
  leakCheck("B's profile shows B's data and none of A's", "/profile", () => [b.email, b.profileWeight]),
  // The taper page renders no row data, only the latest dose's drug preselected; B's email is its positive control.
  leakCheck("B's taper page shows none of A's data", "/taper", () => [b.email]),
  leakCheck(
    "B's export holds B's rows and none of A's",
    "/api/summary/export",
    () => [`dawka;${b.doseDate}`, `dawka;${b.extraDoseDate}`, `waga;${b.weight.date};;${b.weight.shown}`],
    { csv: true },
  ),
];

function tamper(token) {
  return token.slice(0, -1) + (token.endsWith("A") ? "B" : "A");
}

const noStore = (actual) => actual.headers.get("cache-control") === "no-store";

// Anonymous request for a share link: the doctor's view, no cookies (counts against SHARED_REQUEST_BUDGET).
function openShared(token) {
  return request(`/shared/${token}`, { jar: null });
}

// One anonymous share-page step: the owner's markers present (positive control) and the other account's absent.
function shareContentCheck(name, token, positives, negatives) {
  return [
    name,
    async () => {
      const actual = await openShared(token());
      const missing = positives().filter((marker) => !actual.body.includes(marker));
      const leaked = negatives().filter((marker) => marker && actual.body.includes(marker));
      actual.markersOk = missing.length === 0 && leaked.length === 0;
      if (!actual.markersOk) actual.detail = `missing owner markers: [${missing}], leaked markers: [${leaked}]`;
      return actual;
    },
    { status: 200, check: (actual) => actual.markersOk && noStore(actual) },
  ];
}

// R2: each public link shows only its owner's summary, and revoke, a tampered token and account deletion end a link
// without touching the other account's. The page renders doses and weights as `<time datetime="…">` plus pl-PL weights
// and never an email; row ids are only map keys, never text. Only the two content steps below check the other
// account's markers, so an owner-filter break in shared_summary reddens exactly those two. The "generated on" line is
// `datetime="<today>"` and the expiry is a full timestamp, so neither collides with a date marker. Anonymous /shared/
// requests here: 8 (9 with Phase 2's one).
const shareLifecycle = [
  shareContentCheck(
    "A's witness link shows A's summary and none of B's data",
    () => a.shareTokens.witness,
    () => [a.weights.witness.shown, `datetime="${a.weights.witness.date}"`, `datetime="${a.doseDates.witness}"`],
    () => [
      a.email,
      b.email,
      b.weight.shown,
      `datetime="${b.weight.date}"`,
      `datetime="${b.doseDate}"`,
      `datetime="${b.extraDoseDate}"`,
    ],
  ),
  shareContentCheck(
    "B's link shows B's summary and none of A's data",
    () => b.shareToken,
    () => [b.weight.shown, `datetime="${b.doseDate}"`, `datetime="${b.extraDoseDate}"`],
    () => [b.email, ...aLeakMarkers()],
  ),
  [
    // The lifecycle link, not the target: B's revoke attack (Phase 2) aims at the target, and a break there must
    // not redden this step (D6).
    "A revokes A's lifecycle share link",
    () =>
      request("/api/summary/shares/revoke", { jar: jarA, method: "POST", form: { share_id: a.shareIds.lifecycle } }),
    { status: 302, location: "/summary?success=share_revoked" },
  ],
  [
    "A's revoked lifecycle link answers 404",
    () => openShared(a.shareTokens.lifecycle),
    { status: 404, check: (actual) => noStore(actual) && !actual.body.includes(a.weights.witness.shown) },
  ],
  [
    "A's witness link still works after the revoke",
    () => openShared(a.shareTokens.witness),
    { status: 200, bodyIncludes: a.weights.witness.shown, check: noStore },
  ],
  [
    "A tampered witness token answers 404",
    () => openShared(tamper(a.shareTokens.witness)),
    { status: 404, check: (actual) => noStore(actual) && !actual.body.includes(a.weights.witness.shown) },
  ],
  ["A's account is deleted", () => deleteAccount(a), { status: 302, location: "/?deleted=1" }],
  [
    "A's witness link answers 404 after A's deletion",
    () => openShared(a.shareTokens.witness),
    { status: 404, check: (actual) => noStore(actual) && !actual.body.includes(a.weights.witness.shown) },
  ],
  [
    "B's link still works after A's deletion",
    () => openShared(b.shareToken),
    { status: 200, bodyIncludes: b.weight.shown, check: noStore },
  ],
  [
    "Sign-in as A is rejected after A's deletion",
    () => request("/api/auth/signin", { jar: jarA, method: "POST", form: { email: a.email, password } }),
    { status: 302, location: "/auth/signin?error=invalid_credentials" },
  ],
  ["B's account is deleted", () => deleteAccount(b), { status: 302, location: "/?deleted=1" }],
  [
    "B's link answers 404 after B's deletion",
    () => openShared(b.shareToken),
    { status: 404, check: (actual) => noStore(actual) && !actual.body.includes(b.weight.shown) },
  ],
];

const steps = [...seedA, ...seedB, ...attacksOnA, ...leakChecksB, ...shareLifecycle];

// Deletes the account; if the jar lost its session (the route answers not_signed_in), signs in once and retries.
async function deleteAccount(account) {
  const remove = () =>
    request("/api/account/delete", { jar: account.jar, method: "POST", form: { confirm: "DELETE" } });
  let actual = await remove();
  if (actual.location.startsWith("/profile?delete_error=not_signed_in")) {
    await request("/api/auth/signin", { jar: account.jar, method: "POST", form: { email: account.email, password } });
    actual = await remove();
  }
  // The asserted deletion steps in shareLifecycle set this, so the cleanup below does not delete twice.
  if (actual.location.startsWith("/?deleted=1")) account.deleted = true;
  return actual;
}

// Runs after a failing or throwing step too, so a red run never leaves accounts behind for the empty-DB check. On a
// green run both accounts are already deleted by shareLifecycle and these steps SKIP.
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
    if (actual.detail) console.log(`      ${actual.detail}`);
  }
  return ok;
}

// Later steps use the ids and tokens the seed steps capture; after a failed seed step they would run with "" and
// print PASS lines that prove nothing (zod rejects "" with the same *_invalid code an ownership refusal gives).
const seedSteps = new Set([...seedA, ...seedB]);

function reportThrow(name, error) {
  failed++;
  console.log(`FAIL  ${name}  -> threw`);
  console.log(error);
}

try {
  for (const step of steps) {
    try {
      const ok = await runStep(step);
      if (!ok && seedSteps.has(step)) {
        console.log("STOP  a seed step failed, so the later steps would prove nothing: cleaning up");
        break;
      }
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
