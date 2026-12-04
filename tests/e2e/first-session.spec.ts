import { expect, test } from "@playwright/test";
import { SUCCESS_MESSAGES, DOSE_HISTORY_COPY } from "@/lib/errors";
import { todayInWarsaw } from "@/lib/services/cycle";
import { formatDoseDate } from "@/lib/services/doses";
import { MEAL_PHASE_LABELS, MEAL_PLAN_DISCLAIMER } from "@/lib/services/mealplan";
import { deleteAccount, E2E_PASSWORD, hasSession, trySignIn, uniqueEmail } from "./support/account";
import { waitForIslands } from "./support/hydration";
import { recordAuthRequest } from "./support/run-user";

// Test-plan R4: a brand-new user's first session in a real browser, from sign-up to the nausea-adjusted meal plan,
// surviving a reload, ending with account deletion through the UI. The spec creates its own user and does not use the
// run user's session.
test.use({ storageState: { cookies: [], origins: [] } });

// Seeded meals (supabase/migrations/20260928202417_create_doses_and_meals.sql): on day 1 with no exclusions the plan
// lists both; with nausea only nausea-friendly meals stay, so the chicken goes and the shake remains.
const NOT_NAUSEA_FRIENDLY_MEAL = "Pierś z kurczaka z ryżem i warzywami";
const NAUSEA_FRIENDLY_MEAL = "Koktajl proteinowy bananowy";
const NAUSEA_TOGGLE = "Mam dziś nudności (pokaż tylko lżejsze posiłki)";

const account = { email: "", signUpSubmitted: false, deleteSubmitted: false, deleted: false };

test.beforeEach(() => {
  Object.assign(account, {
    email: uniqueEmail("first-session"),
    signUpSubmitted: false,
    deleteSubmitted: false,
    deleted: false,
  });
});

// Runs only when the test stopped before its own deletion was proven. Uses the browser context's cookies (signing in
// again if the session is gone) and asserts every call, so a failed cleanup fails the run.
test.afterEach(async ({ page, baseURL }) => {
  if (account.deleted || !account.signUpSubmitted) return;
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const request = page.context().request;

  if (!(await hasSession(request))) {
    const signIn = await trySignIn(request, baseURL, account.email);
    if (signIn === "refused") {
      // Refused credentials prove the account is gone only if the UI deletion was already submitted.
      expect(account.deleteSubmitted, `${account.email} could not sign in for cleanup; it may still exist`).toBe(true);
      return;
    }
  }
  await deleteAccount(request, baseURL, account.email);
});

test("new user reaches a nausea-adjusted meal plan that survives a reload", async ({ page }) => {
  const today = todayInWarsaw(new Date());
  const chickenMeal = page.getByText(NOT_NAUSEA_FRIENDLY_MEAL, { exact: true });
  const shakeMeal = page.getByText(NAUSEA_FRIENDLY_MEAL, { exact: true });
  const nauseaToggle = page.getByRole("checkbox", { name: NAUSEA_TOGGLE });

  await test.step("sign up", async () => {
    await page.goto("/auth/signup");
    await waitForIslands(page);
    await page.getByLabel("E-mail").fill(account.email);
    await page.getByLabel("Hasło", { exact: true }).fill(E2E_PASSWORD);
    await page.getByLabel("Powtórz hasło", { exact: true }).fill(E2E_PASSWORD);
    account.signUpSubmitted = true;
    // The UI's GoTrue requests count towards the run's cap like the helpers' (support/run-user.ts).
    await recordAuthRequest(`UI sign-up ${account.email}`);
    await page.getByRole("button", { name: "Załóż konto" }).click();

    await expect(page).toHaveURL(/\/auth\/confirm-email$/);
    await expect(page.getByRole("heading", { level: 1, name: "Sprawdź swoją skrzynkę e-mail" })).toBeVisible();
  });

  await test.step("sign in and open the dashboard", async () => {
    await page.getByRole("link", { name: "Wróć do logowania" }).click();
    await expect(page).toHaveURL(/\/auth\/signin$/);
    await waitForIslands(page);
    await page.getByLabel("E-mail").fill(account.email);
    await page.getByLabel("Hasło", { exact: true }).fill(E2E_PASSWORD);
    await recordAuthRequest(`UI sign-in ${account.email}`);
    await page.getByRole("button", { name: "Zaloguj się" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/");

    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: "Panel" })).toBeVisible();
  });

  await test.step("empty dashboard asks for doses and weight", async () => {
    await expect(page.getByText(DOSE_HISTORY_COPY.empty, { exact: true })).toBeVisible();
    await expect(page.getByText("i zobacz cel białkowy oraz plan posiłków.")).toBeVisible();
  });

  await test.step("set the weight in the profile", async () => {
    await page.getByRole("link", { name: "profilu" }).click();
    await expect(page).toHaveURL(/\/profile$/);
    await waitForIslands(page);
    await page.getByLabel("Waga (kg)", { exact: true }).fill("80");
    await page.getByRole("button", { name: "Zapisz profil" }).click();

    await expect(page).toHaveURL(/\/profile\?success=1$/);
    await expect(page.getByText("Profil został zaktualizowany.", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Waga (kg)", { exact: true })).toHaveValue("80");
  });

  await test.step("log the first Ozempic dose for today", async () => {
    await page.goto("/dashboard");
    await page.getByRole("radio", { name: "Ozempic" }).check();
    await expect(page.getByLabel("Data dawki")).toHaveValue(today);
    await page.getByRole("button", { name: "Zapisz dawkę" }).click();

    await expect(page).toHaveURL(/\/dashboard\?success=1$/);
    await expect(page.getByText(SUCCESS_MESSAGES["1"], { exact: true })).toBeVisible();
    await expect(page.getByText("Dzień 1 / 7", { exact: true })).toBeVisible();
  });

  await test.step("the post-injection plan lists both meals", async () => {
    const phase = MEAL_PHASE_LABELS.post_injection;
    await expect(page.getByRole("note").filter({ hasText: MEAL_PLAN_DISCLAIMER.heading })).toBeVisible();
    await expect(page.getByText("Dzisiejszy cel białkowy", { exact: true })).toBeVisible();
    await expect(page.getByText(`${phase.label} · ${phase.days}`, { exact: true })).toBeVisible();
    await expect(chickenMeal).toBeVisible();
    await expect(shakeMeal).toBeVisible();
  });

  await test.step("ticking nausea swaps in the lighter plan", async () => {
    await expect(nauseaToggle).not.toBeChecked();
    // The checkbox submits its form on change; there is no submit button.
    await nauseaToggle.click();

    await expect(page).toHaveURL(/\/dashboard\?success=nausea_saved$/);
    await expect(page.getByText(SUCCESS_MESSAGES.nausea_saved, { exact: true })).toBeVisible();
    await expect(nauseaToggle).toBeChecked();
    await expect(chickenMeal).toHaveCount(0);
    await expect(shakeMeal).toBeVisible();
  });

  await test.step("nausea, plan and dose survive a reload", async () => {
    await page.reload();

    await expect(nauseaToggle).toBeChecked();
    await expect(shakeMeal).toBeVisible();
    await expect(chickenMeal).toHaveCount(0);
    await expect(page.getByRole("heading", { name: DOSE_HISTORY_COPY.heading })).toBeVisible();
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "Ozempic" })
        .filter({ hasText: formatDoseDate(today) }),
    ).toHaveCount(1);
    await expect(page.getByText(DOSE_HISTORY_COPY.empty, { exact: true })).toHaveCount(0);
  });

  await test.step("delete the account from the profile", async () => {
    await page.goto("/profile");
    await waitForIslands(page);
    const dangerZone = page.getByRole("region", { name: "Strefa niebezpieczna" });
    await dangerZone.getByLabel("Wpisz DELETE, aby potwierdzić").fill("DELETE");
    account.deleteSubmitted = true;
    await dangerZone.getByRole("button", { name: "Usuń moje konto" }).click();

    await expect(page).toHaveURL(/\/\?deleted=1$/);
    await expect(page.getByText("Twoje konto zostało usunięte.", { exact: true })).toBeVisible();
    account.deleted = true;
  });
});
