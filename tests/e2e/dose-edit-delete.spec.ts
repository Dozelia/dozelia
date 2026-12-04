import { expect, test, type Page } from "@playwright/test";
import { DOSE_DELETE_COPY, DOSE_EDIT_COPY, SUCCESS_MESSAGES } from "@/lib/errors";
import { todayInWarsaw } from "@/lib/services/cycle";
import { formatDoseDate } from "@/lib/services/doses";
import { MEAL_PHASE_LABELS } from "@/lib/services/mealplan";
import {
  daysBefore,
  deleteFreshUser,
  freshUser,
  seedDose,
  seedProfileWeight,
  signUpAndSignIn,
  type FreshUser,
} from "./support/account";

// Test-plan R3 and R4: correcting a dose in the browser (delete, then edit the date) moves the cycle day and today's
// meal plan to the remaining dose. The spec creates its own user over HTTP, seeds a profile weight (so the plan shows)
// and two Ozempic doses, and deletes the user in afterEach.
test.use({ storageState: { cookies: [], origins: [] } });

// Seeded meals (supabase/migrations/20260928202417_create_doses_and_meals.sql): 18 g of protein, so it is listed only
// once the plan drops the 20 g minimum on days 6+.
const PRE_NEXT_DOSE_ONLY_MEAL = "Tradycyjne pierogi z mięsem";

let user: FreshUser;

test.beforeEach(() => {
  user = freshUser("dose");
});

test.afterEach(async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  await deleteFreshUser(page.context().request, baseURL, user);
});

// The drug and date as the history row names its controls (doseRowLabel in src/lib/services/doses.ts).
function rowLabel(doseDate: string): string {
  return `Ozempic, ${formatDoseDate(doseDate)}`;
}

// One dose history row, found by its delete toggle's accessible name.
function doseRow(page: Page, doseDate: string) {
  return page
    .getByRole("listitem")
    .filter({ has: page.getByLabel(`${DOSE_DELETE_COPY.toggle}: ${rowLabel(doseDate)}`, { exact: true }) });
}

function phaseLabel(phase: keyof typeof MEAL_PHASE_LABELS): string {
  return `${MEAL_PHASE_LABELS[phase].label} · ${MEAL_PHASE_LABELS[phase].days}`;
}

test("deleting and re-dating a dose moves the cycle day and plan to the remaining dose", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const today = todayInWarsaw(new Date());
  const threeDaysAgo = daysBefore(today, 3);
  const fiveDaysAgo = daysBefore(today, 5);
  const historyRows = page.getByLabel(new RegExp(`^${DOSE_DELETE_COPY.toggle}: `));
  const preNextDoseMeal = page.getByText(PRE_NEXT_DOSE_ONLY_MEAL, { exact: true });

  await test.step("seed a weight and Ozempic doses today and 3 days ago", async () => {
    const request = page.context().request;
    await signUpAndSignIn(request, baseURL, user);
    await seedProfileWeight(request, baseURL, "80");
    await seedDose(request, baseURL, "ozempic", threeDaysAgo);
    await seedDose(request, baseURL, "ozempic", today);

    await page.goto("/dashboard");
    await expect(page.getByText("Dzień 1 / 7", { exact: true })).toBeVisible();
    await expect(historyRows).toHaveCount(2);
  });

  await test.step("delete today's dose", async () => {
    const row = doseRow(page, today);
    await row.getByLabel(`${DOSE_DELETE_COPY.toggle}: ${rowLabel(today)}`, { exact: true }).click();
    await row.getByRole("button", { name: `${DOSE_DELETE_COPY.confirm}: ${rowLabel(today)}`, exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard\?success=dose_deleted$/);
    await expect(page.getByText(SUCCESS_MESSAGES.dose_deleted, { exact: true })).toBeVisible();
    await expect(page.getByText("Dzień 4 / 7", { exact: true })).toBeVisible();
    await expect(page.getByText(phaseLabel("mid_cycle"), { exact: true })).toBeVisible();
    await expect(preNextDoseMeal).toHaveCount(0);
    await expect(historyRows).toHaveCount(1);
    await expect(doseRow(page, today)).toHaveCount(0);
    await expect(doseRow(page, threeDaysAgo)).toHaveCount(1);
  });

  await test.step("move the remaining dose to 5 days ago", async () => {
    const row = doseRow(page, threeDaysAgo);
    await row.getByLabel(`${DOSE_EDIT_COPY.toggle}: ${rowLabel(threeDaysAgo)}`, { exact: true }).click();
    await row.getByLabel("Data dawki").fill(fiveDaysAgo);
    await row.getByRole("button", { name: DOSE_EDIT_COPY.submit, exact: true }).click();

    await expect(page).toHaveURL(/\/dashboard\?success=dose_updated$/);
    await expect(page.getByText(SUCCESS_MESSAGES.dose_updated, { exact: true })).toBeVisible();
    await expect(page.getByText("Dzień 6 / 7", { exact: true })).toBeVisible();
    await expect(page.getByText(phaseLabel("pre_next_dose"), { exact: true })).toBeVisible();
    await expect(preNextDoseMeal).toBeVisible();
    await expect(historyRows).toHaveCount(1);
    await expect(doseRow(page, fiveDaysAgo)).toHaveCount(1);
  });
});
