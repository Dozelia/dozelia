import { expect, test } from "@playwright/test";

// Anonymous visitor: no stored session, independent of any setup project.
test.use({ storageState: { cookies: [], origins: [] } });

test("anonymous visitor opening /dashboard lands on the sign-in page", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).not.toHaveURL(/\/auth\/signin(\?|$)/); // RED PROOF: inverted on purpose
  await expect(page.getByRole("heading", { level: 1, name: "Logowanie" })).toBeVisible();
});
