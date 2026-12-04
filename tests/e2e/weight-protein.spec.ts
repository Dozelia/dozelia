import { expect, test } from "@playwright/test";
import { SUCCESS_MESSAGES, WEIGHT_LOG_COPY } from "@/lib/errors";
import { todayInWarsaw } from "@/lib/services/cycle";
import { formatDoseDate } from "@/lib/services/doses";
import {
  deleteFreshUser,
  freshUser,
  seedDose,
  seedProfileWeight,
  signUpAndSignIn,
  type FreshUser,
} from "./support/account";

// Test-plan R3 and R4: a weight logged in the browser replaces the profile weight in today's protein target
// (1.2 g per kg, rounded: 80 kg → 96 g, 90 kg → 108 g). The spec creates its own user over HTTP, seeds a profile weight
// and today's dose (so the dashboard shows the target), and deletes the user in afterEach.
test.use({ storageState: { cookies: [], origins: [] } });

let user: FreshUser;

test.beforeEach(() => {
  user = freshUser("weight");
});

test.afterEach(async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  await deleteFreshUser(page.context().request, baseURL, user);
});

test("a logged weight replaces the profile weight in the protein target", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const today = todayInWarsaw(new Date());

  await test.step("seed a profile weight of 80 kg and today's dose", async () => {
    const request = page.context().request;
    await signUpAndSignIn(request, baseURL, user);
    await seedProfileWeight(request, baseURL, "80");
    await seedDose(request, baseURL, "ozempic", today);

    await page.goto("/dashboard");
    await expect(page.getByText("Dzisiejszy cel białkowy", { exact: true })).toBeVisible();
    await expect(page.getByText("96g", { exact: true })).toBeVisible();
    await expect(page.getByText("(80 kg).")).toBeVisible();
  });

  await test.step("log 90 kg for today", async () => {
    await page.goto("/weight");
    await expect(page.getByText(WEIGHT_LOG_COPY.empty, { exact: true })).toBeVisible();
    await expect(page.getByLabel("Data pomiaru")).toHaveValue(today);
    await page.getByLabel("Waga (kg)").fill("90");
    await page.getByRole("button", { name: WEIGHT_LOG_COPY.submit, exact: true }).click();

    await expect(page).toHaveURL(/\/weight\?success=weight_saved$/);
    await expect(page.getByText(SUCCESS_MESSAGES.weight_saved, { exact: true })).toBeVisible();
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "90 kg" })
        .filter({ hasText: formatDoseDate(today) }),
    ).toHaveCount(1);
  });

  await test.step("the dashboard target follows the logged weight", async () => {
    await page.goto("/dashboard");

    await expect(page.getByText("108g", { exact: true })).toBeVisible();
    await expect(page.getByText("96g", { exact: true })).toHaveCount(0);
    await expect(page.getByText("(90 kg, wpis z ")).toBeVisible();
  });
});
