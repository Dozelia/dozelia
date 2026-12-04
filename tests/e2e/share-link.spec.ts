import { expect, test } from "@playwright/test";
import { SHARE_COPY, SHARED_SUMMARY_COPY, SUCCESS_MESSAGES } from "@/lib/errors";

// Test-plan R2 and R4: the link the owner copies is the link a doctor opens anonymously, and once the owner ends it
// that same link answers "not found". Runs as the per-run user (auth.setup.ts). A link left active by a failed run is
// removed with the account by auth.teardown.ts (the deletion cascades to summary_shares).
// Exactly 2 anonymous /shared/ requests per run: the endpoint allows 30 per 60 s, shared with smoke.

test("copied share link opens for an anonymous doctor and stops working after revoke", async ({
  page,
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const origin = new URL(baseURL).origin;
  // The copy button stays hidden unless the clipboard API is usable, so grant it for the app's origin.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin });

  // The doctor: a fresh context with no session, closed at the end even when a step fails.
  const doctor = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const doctorPage = await doctor.newPage();
    let copiedLink = "";

    await test.step("create a share link with consent", async () => {
      await page.goto("/summary");
      await expect(page.getByRole("heading", { level: 2, name: SHARE_COPY.heading })).toBeVisible();
      await page.getByRole("checkbox", { name: SHARE_COPY.consent }).check();
      await page.getByRole("button", { name: SHARE_COPY.submit }).click();

      await expect(page).toHaveURL(/\/summary\/share$/);
      await expect(page.getByRole("heading", { level: 1, name: SHARE_COPY.createdHeading })).toBeVisible();
    });

    await test.step("copy the link to the clipboard", async () => {
      const copyButton = page.getByRole("button", { name: SHARE_COPY.copyLink });
      await copyButton.click();

      await expect(page.getByRole("button", { name: SHARE_COPY.copied })).toBeVisible();
      await expect(page.getByRole("status")).toHaveText(SHARE_COPY.copiedStatus);

      const shownLink = await page.getByLabel(SHARE_COPY.linkLabel, { exact: true }).inputValue();
      copiedLink = await page.evaluate(() => navigator.clipboard.readText());
      expect(copiedLink).toBe(shownLink);
      expect(copiedLink.startsWith(`${origin}/shared/`), `copied link ${copiedLink}`).toBe(true);
    });

    await test.step("an anonymous visitor opens the copied link", async () => {
      const response = await doctorPage.goto(copiedLink);
      // The outage notice reuses the same heading, so the status tells a live summary apart from it.
      expect(response?.status()).toBe(200);
      await expect(doctorPage.getByRole("heading", { level: 1, name: SHARED_SUMMARY_COPY.heading })).toBeVisible();
      await expect(doctorPage.getByText(`${SHARED_SUMMARY_COPY.expiryLabel}:`, { exact: true })).toBeVisible();
    });

    await test.step("the owner ends the link", async () => {
      await page.goto("/summary");
      await expect(page.getByRole("heading", { level: 2, name: SHARE_COPY.activeHeading })).toBeVisible();
      // Other specs (share-copy-fallbacks.spec.ts) leave links on the run user, so act only on this spec's link: the
      // list is newest first, and the link made above is the newest.
      const activeLinks = page.getByRole("listitem").filter({ hasText: `${SHARE_COPY.createdLabel}:` });
      const ownLink = activeLinks.first();
      await expect(ownLink).toBeVisible();
      const linksBefore = await activeLinks.count();

      await ownLink.getByText(SHARE_COPY.revokeToggle, { exact: true }).click();
      const revokeButton = ownLink.getByRole("button", { name: new RegExp(`^${SHARE_COPY.revokeConfirm} `) });
      // Links made within the same minute share a created-at label, so count rows with this one's label too.
      const createdAt = (await revokeButton.innerText()).slice(SHARE_COPY.revokeConfirm.length).trim();
      const sameLabelLinks = activeLinks.filter({ hasText: createdAt });
      const sameLabelBefore = await sameLabelLinks.count();
      await revokeButton.click();

      await expect(page).toHaveURL(/\/summary\?success=share_revoked$/);
      await expect(page.getByText(SUCCESS_MESSAGES.share_revoked, { exact: true })).toBeVisible();
      await expect(activeLinks).toHaveCount(linksBefore - 1);
      await expect(sameLabelLinks).toHaveCount(sameLabelBefore - 1);
    });

    await test.step("the same link now answers not found", async () => {
      const response = await doctorPage.goto(copiedLink);
      expect(response?.status()).toBe(404);
      await expect(
        doctorPage.getByRole("heading", { level: 1, name: SHARED_SUMMARY_COPY.notFoundHeading }),
      ).toBeVisible();
      await expect(doctorPage.getByRole("heading", { name: SHARED_SUMMARY_COPY.heading })).toHaveCount(0);
    });
  } finally {
    await doctor.close();
  }
});
