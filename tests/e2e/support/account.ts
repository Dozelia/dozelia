import { expect, type APIRequestContext } from "@playwright/test";

// Account helpers over HTTP, the same form posts as scripts/smoke.mjs. Astro's origin check rejects a form post whose
// Origin is not the app's own, and Playwright's request context sends none, so every call sends what a browser sends.
// Each helper asserts the exact redirect: a refused call turns the run red instead of leaving an account behind.

// GoTrue's email check may reject the IETF-reserved example.com (RFC 2606); smoke uses gmail.com for the same reason.
export const E2E_PASSWORD = "E2e-Test-Passw0rd!";

export function uniqueEmail(label: string): string {
  return `e2e-${label}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@gmail.com`;
}

async function postForm(request: APIRequestContext, baseURL: string, path: string, form: Record<string, string>) {
  return request.post(path, { form, headers: { Origin: new URL(baseURL).origin }, maxRedirects: 0 });
}

function location(response: { headers(): Record<string, string> }): string | undefined {
  return response.headers().location;
}

export async function signUp(request: APIRequestContext, baseURL: string, email: string): Promise<void> {
  const response = await postForm(request, baseURL, "/api/auth/signup", { email, password: E2E_PASSWORD });
  expect(response.status(), `sign-up of ${email}`).toBe(302);
  expect(location(response), `sign-up of ${email}`).toBe("/auth/confirm-email");
}

// "signed-in" on success, "refused" when GoTrue rejects the credentials (the account does not exist or was deleted).
// Any other answer (rate limit, outage) fails the call.
export async function trySignIn(
  request: APIRequestContext,
  baseURL: string,
  email: string,
): Promise<"signed-in" | "refused"> {
  const response = await postForm(request, baseURL, "/api/auth/signin", { email, password: E2E_PASSWORD });
  expect(response.status(), `sign-in of ${email}`).toBe(302);
  const target = location(response);
  if (target === "/") return "signed-in";
  expect(target, `sign-in of ${email}`).toBe("/auth/signin?error=invalid_credentials");
  return "refused";
}

export async function signIn(request: APIRequestContext, baseURL: string, email: string): Promise<void> {
  expect(await trySignIn(request, baseURL, email), `sign-in of ${email}`).toBe("signed-in");
}

export async function expectSignInRefused(request: APIRequestContext, baseURL: string, email: string): Promise<void> {
  expect(await trySignIn(request, baseURL, email), `sign-in of deleted ${email}`).toBe("refused");
}

// True when the request context carries a session the server accepts (a protected page answers 200, not a redirect).
export async function hasSession(request: APIRequestContext): Promise<boolean> {
  const response = await request.get("/dashboard", { maxRedirects: 0 });
  if (response.status() === 200) return true;
  expect(response.status(), "anonymous /dashboard").toBe(302);
  expect(location(response), "anonymous /dashboard").toBe("/auth/signin");
  return false;
}

// Deletes the account the request context is signed in as (same call as the profile's "Usuń moje konto").
export async function deleteAccount(request: APIRequestContext, baseURL: string, email: string): Promise<void> {
  const response = await postForm(request, baseURL, "/api/account/delete", { confirm: "DELETE" });
  expect(response.status(), `account deletion of ${email}`).toBe(302);
  expect(location(response), `account deletion of ${email}`).toBe("/?deleted=1");
}
