import { test as setup } from "@playwright/test";
import { signIn, signUp, uniqueEmail } from "./support/account";
import { AUTH_FILE, clearRunUser, resetAuthRequests, saveRunUserEmail } from "./support/run-user";

// One unique user per run, created over HTTP (no UI): specs in the `chromium` project start signed in as it, and
// auth.teardown.ts deletes it after they finish.
setup("create the run user and save its session", async ({ request, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  await clearRunUser();
  await resetAuthRequests();

  const email = uniqueEmail("run");
  await saveRunUserEmail(email);
  await signUp(request, baseURL, email);
  await signIn(request, baseURL, email);

  await request.storageState({ path: AUTH_FILE });
});
