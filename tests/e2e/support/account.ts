import { expect, type APIRequestContext } from "@playwright/test";
import type { Drug } from "@/types";
import { recordAuthRequest } from "./run-user";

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
  await recordAuthRequest(`sign-up ${email}`);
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
  await recordAuthRequest(`sign-in ${email}`);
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

// A user a single spec creates for itself over HTTP, so the browser steps start from seeded data. `signUpSent` turns
// true before the sign-up request leaves, so the cleanup also covers a sign-up that failed after reaching GoTrue.
export interface FreshUser {
  email: string;
  signUpSent: boolean;
}

export function freshUser(label: string): FreshUser {
  return { email: uniqueEmail(label), signUpSent: false };
}

// Signs the user up and in through `request`; pass a browser context's request client so its pages share the session.
export async function signUpAndSignIn(request: APIRequestContext, baseURL: string, user: FreshUser): Promise<void> {
  user.signUpSent = true;
  await signUp(request, baseURL, user.email);
  await signIn(request, baseURL, user.email);
}

// Deletes a fresh user with asserted calls (signing in again only if the session is gone), so a failed cleanup fails
// the run instead of leaving the account behind.
export async function deleteFreshUser(request: APIRequestContext, baseURL: string, user: FreshUser): Promise<void> {
  if (!user.signUpSent) return;
  if (!(await hasSession(request))) await signIn(request, baseURL, user.email);
  await deleteAccount(request, baseURL, user.email);
}

// The calendar date `days` before a YYYY-MM-DD date. Pass the Warsaw "today" from todayInWarsaw (lessons.md).
export function daysBefore(isoDate: string, days: number): string {
  return new Date(Date.parse(isoDate) - days * 86_400_000).toISOString().slice(0, 10);
}

// Same form post as the profile's "Zapisz profil" with only the weight set: no goal, exclusions or doctor opt-out.
export async function seedProfileWeight(request: APIRequestContext, baseURL: string, weightKg: string): Promise<void> {
  const response = await postForm(request, baseURL, "/api/profile", { weight: weightKg, goal_weight: "" });
  expect(response.status(), `profile weight ${weightKg}`).toBe(302);
  expect(location(response), `profile weight ${weightKg}`).toBe("/profile?success=1");
}

export async function seedDose(
  request: APIRequestContext,
  baseURL: string,
  drug: Drug,
  doseDate: string,
): Promise<void> {
  const response = await postForm(request, baseURL, "/api/doses", { drug, dose_date: doseDate });
  expect(response.status(), `${drug} dose on ${doseDate}`).toBe(302);
  expect(location(response), `${drug} dose on ${doseDate}`).toBe("/dashboard?success=1");
}
