import { test as teardown } from "@playwright/test";
import { deleteAccount, expectSignInRefused, signIn } from "./support/account";
import { AUTH_FILE, clearRunUser, hasAuthFile, readRunUserEmail } from "./support/run-user";

// Deletes the run user created by auth.setup.ts and proves it is gone: its credentials no longer sign in.
teardown("delete the run user", async ({ playwright, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const email = await readRunUserEmail();

  // Without a saved session the setup failed after the sign-up; sign in so the account can still be deleted.
  const savedSession = await hasAuthFile();
  const session = await playwright.request.newContext({
    baseURL,
    storageState: savedSession ? AUTH_FILE : undefined,
  });
  try {
    if (!savedSession) await signIn(session, baseURL, email);
    await deleteAccount(session, baseURL, email);
  } finally {
    await session.dispose();
  }

  const anonymous = await playwright.request.newContext({ baseURL });
  try {
    await expectSignInRefused(anonymous, baseURL, email);
  } finally {
    await anonymous.dispose();
  }

  await clearRunUser();
});
