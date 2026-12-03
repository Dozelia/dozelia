import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

// The per-run user: auth.setup.ts creates it, specs in the `chromium` project use its session, auth.teardown.ts
// deletes it. Both files are gitignored (playwright/.auth/).
export const AUTH_FILE = "playwright/.auth/user.json";
const USER_FILE = "playwright/.auth/user-email.json";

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
