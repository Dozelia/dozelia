import { appendFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// The per-run user: auth.setup.ts creates it, specs in the `chromium` project use its session, auth.teardown.ts
// deletes it. All files here are gitignored (playwright/.auth/).
export const AUTH_FILE = "playwright/.auth/user.json";
const USER_FILE = "playwright/.auth/user-email.json";

// GoTrue allows 30 sign-ups + sign-ins per 5 min per IP (`sign_in_sign_ups` in supabase/config.toml), shared in CI's
// `smoke` job with scripts/smoke.mjs (7) and scripts/smoke-isolation.mjs (budget 8). A green run makes 9: setup 2,
// first-session 2 (UI), dose and weight specs 2 each, teardown's refused sign-in 1. auth.teardown.ts fails above this.
export const AUTH_REQUEST_CAP = 10;
// One line per sign-up or sign-in a run makes. A file, not module state: setup, specs and teardown can run in different
// worker processes.
const AUTH_REQUESTS_FILE = "playwright/.auth/auth-requests.log";

export async function clearRunUser(): Promise<void> {
  await rm(AUTH_FILE, { force: true });
  await rm(USER_FILE, { force: true });
}

// Written before the sign-up request, so the teardown can find an account even if the setup fails after creating it.
export async function saveRunUserEmail(email: string): Promise<void> {
  await mkdir(path.dirname(USER_FILE), { recursive: true });
  await writeFile(USER_FILE, JSON.stringify({ email }));
}

export async function readRunUserEmail(): Promise<string> {
  const { email } = JSON.parse(await readFile(USER_FILE, "utf8")) as { email?: unknown };
  if (typeof email !== "string" || !email) throw new Error(`${USER_FILE} holds no email.`);
  return email;
}

export async function hasAuthFile(): Promise<boolean> {
  return readFile(AUTH_FILE).then(
    () => true,
    (error: unknown) => {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return false;
      throw error;
    },
  );
}

// Called once by auth.setup.ts, before the run's first auth request.
export async function resetAuthRequests(): Promise<void> {
  await mkdir(path.dirname(AUTH_REQUESTS_FILE), { recursive: true });
  await writeFile(AUTH_REQUESTS_FILE, "");
}

// Called before each sign-up or sign-in request is sent, so a request that fails still counts.
export async function recordAuthRequest(label: string): Promise<void> {
  await appendFile(AUTH_REQUESTS_FILE, `${label}\n`);
}

// Every request recorded since the reset. A missing file means the setup never reset it, which fails the read.
export async function readAuthRequests(): Promise<string[]> {
  return (await readFile(AUTH_REQUESTS_FILE, "utf8")).split("\n").filter(Boolean);
}
