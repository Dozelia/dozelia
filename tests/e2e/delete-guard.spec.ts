import { expect, test, type Page } from "@playwright/test";
import { waitForIslands } from "./support/hydration";

// Test-plan R4: the irreversible "Usuń moje konto" button stays disabled until the confirmation is exactly DELETE
// (src/components/profile/DeleteAccountForm.tsx). Runs as the per-run user and never clicks the button, so no data
// changes.
const CONFIRM_LABEL = "Wpisz DELETE, aby potwierdzić";
const DELETE_BUTTON = "Usuń moje konto";

function dangerZone(page: Page) {
  return page.getByRole("region", { name: "Strefa niebezpieczna" });
}

test.describe("before hydration", () => {
  // Without JavaScript the page is the server HTML alone, so this is what a user sees before the island hydrates.
  test.use({ javaScriptEnabled: false });

  test("the delete button is disabled in the server-rendered profile", async ({ page }) => {
    await page.goto("/profile");

    await expect(dangerZone(page).getByLabel(CONFIRM_LABEL)).toHaveValue("");
    await expect(dangerZone(page).getByRole("button", { name: DELETE_BUTTON })).toBeDisabled();
  });
});

test("the delete button enables only for the exact confirmation DELETE", async ({ page }) => {
  await page.goto("/profile");
  await waitForIslands(page);
  const confirm = dangerZone(page).getByLabel(CONFIRM_LABEL);
  const deleteButton = dangerZone(page).getByRole("button", { name: DELETE_BUTTON });

  await expect(deleteButton).toBeDisabled();

  // Each near miss starts from an enabled button, so the assertion shows the value itself disables it.
  for (const nearMiss of ["delete", " DELETE", "DELETE ", "DELET"]) {
    await test.step(`"${nearMiss}" keeps it disabled`, async () => {
      await confirm.fill("DELETE");
      await expect(deleteButton).toBeEnabled();
      await confirm.fill(nearMiss);
      await expect(deleteButton).toBeDisabled();
    });
  }

  await confirm.fill("DELETE");
  await expect(deleteButton).toBeEnabled();
});
