import { expect, test, type Locator, type Page } from "@playwright/test";
import { ERROR_MESSAGES } from "@/lib/errors";
import { waitForIslands } from "./support/hydration";

// Test-plan R4: the sign-up and sign-in islands stop invalid input in the browser with Polish messages, before any
// request reaches the auth API. Anonymous visitor, no account is created and no GoTrue request is made.
test.use({ storageState: { cookies: [], origins: [] } });

// Every request to the auth API the page makes, recorded from before the first navigation.
function recordAuthRequests(page: Page): string[] {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/auth/")) requests.push(`${request.method()} ${request.url()}`);
  });
  return requests;
}

// The error is shown and tied to its field (aria-invalid + aria-describedby), so a screen reader reads it too.
async function expectFieldError(field: Locator, message: string): Promise<void> {
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await expect(field).toHaveAccessibleDescription(message);
}

async function expectNoFieldError(field: Locator): Promise<void> {
  await expect(field).not.toHaveAttribute("aria-invalid");
  await expect(field).toHaveAccessibleDescription("");
}

test("sign-up form blocks invalid input with Polish messages and sends nothing", async ({ page }) => {
  const authRequests = recordAuthRequests(page);
  const email = page.getByLabel("E-mail");
  const password = page.getByLabel("Hasło", { exact: true });
  const confirmPassword = page.getByLabel("Powtórz hasło", { exact: true });
  const submit = page.getByRole("button", { name: "Załóż konto" });

  await page.goto("/auth/signup");
  await waitForIslands(page);

  await test.step("an empty form asks for every field", async () => {
    await submit.click();

    await expectFieldError(email, ERROR_MESSAGES.email_required);
    await expectFieldError(password, ERROR_MESSAGES.password_required);
    await expectFieldError(confirmPassword, ERROR_MESSAGES.password_confirm_required);
  });

  await test.step("a malformed email, a short password and a different confirmation are each named", async () => {
    await email.fill("not-an-email");
    await password.fill("abcde");
    await confirmPassword.fill("abcdf");
    await submit.click();

    await expectFieldError(email, ERROR_MESSAGES.invalid_email);
    await expectFieldError(password, ERROR_MESSAGES.weak_password);
    await expectFieldError(confirmPassword, ERROR_MESSAGES.passwords_mismatch);
  });

  await test.step("typing in the email field clears only its own error", async () => {
    await email.fill("still-not-an-email");

    await expectNoFieldError(email);
    await expectFieldError(password, ERROR_MESSAGES.weak_password);
    await expectFieldError(confirmPassword, ERROR_MESSAGES.passwords_mismatch);
  });

  await test.step("the form never left the page or called the auth API", async () => {
    await expect(page).toHaveURL(/\/auth\/signup$/);
    expect(authRequests).toEqual([]);
  });
});

test("sign-in form blocks an empty submit with Polish messages and sends nothing", async ({ page }) => {
  const authRequests = recordAuthRequests(page);
  const email = page.getByLabel("E-mail");
  const password = page.getByLabel("Hasło", { exact: true });

  await page.goto("/auth/signin");
  await waitForIslands(page);
  await page.getByRole("button", { name: "Zaloguj się" }).click();

  await expectFieldError(email, ERROR_MESSAGES.email_required);
  await expectFieldError(password, ERROR_MESSAGES.password_required);
  await expect(page).toHaveURL(/\/auth\/signin$/);
  expect(authRequests).toEqual([]);
});
