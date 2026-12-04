import { expect, test, type Page } from "@playwright/test";
import { SHARE_COPY } from "@/lib/errors";
import { AUTH_FILE } from "./support/run-user";

// Test-plan R4: the two fallbacks of the copy script on /summary/share. When the clipboard refuses, the link is
// selected for a manual copy; without JavaScript the copy button stays hidden and the read-only field is the way out.
// Runs as the per-run user. Each test leaves one active link behind (share-link.spec.ts counts only its own), removed
// with the account by auth.teardown.ts. No anonymous /shared/ request is made here.

// The share page exists only as the answer to the POST from /summary.
async function createShareLink(page: Page): Promise<void> {
  await page.goto("/summary");
  await page.getByRole("checkbox", { name: SHARE_COPY.consent }).check();
  await page.getByRole("button", { name: SHARE_COPY.submit }).click();

  await expect(page).toHaveURL(/\/summary\/share$/);
  await expect(page.getByRole("heading", { level: 1, name: SHARE_COPY.createdHeading })).toBeVisible();
}

test("a refused clipboard selects the whole link for a manual copy", async ({ page }) => {
  // The browser keeps the clipboard API (secure context, writeText present), so the button shows, but every write is
  // refused, as when the user denies clipboard access.
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      configurable: true,
      value: () => Promise.reject(new DOMException("Write permission denied.", "NotAllowedError")),
    });
  });
  await createShareLink(page);
  const field = page.getByLabel(SHARE_COPY.linkLabel, { exact: true });

  const link = await field.inputValue();
  expect(link, "the field holds a link").not.toBe("");

  await page.getByRole("button", { name: SHARE_COPY.copyLink }).click();

  await expect(field).toBeFocused();
  await expect
    .poll(() => field.evaluate((input: HTMLInputElement) => ({ start: input.selectionStart, end: input.selectionEnd })))
    .toEqual({ start: 0, end: link.length });

  // Nothing claims a copy that did not happen.
  await expect(page.getByRole("button", { name: SHARE_COPY.copyLink })).toBeVisible();
  await expect(page.getByRole("button", { name: SHARE_COPY.copied })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("");
});

test("without JavaScript the copy button stays hidden and the read-only link is shown", async ({
  browser,
  baseURL,
}) => {
  if (!baseURL) throw new Error("playwright.config.ts must set use.baseURL.");
  const origin = new URL(baseURL).origin;
  const noJs = await browser.newContext({ baseURL, javaScriptEnabled: false, storageState: AUTH_FILE });
  try {
    const page = await noJs.newPage();
    await createShareLink(page);

    const copyButton = page.getByRole("button", { name: SHARE_COPY.copyLink, includeHidden: true });
    await expect(copyButton).toHaveCount(1);
    await expect(copyButton).toBeHidden();

    const field = page.getByLabel(SHARE_COPY.linkLabel, { exact: true });
    await expect(field).toBeVisible();
    await expect(field).not.toBeEditable();
    expect(await field.inputValue()).toMatch(new RegExp(`^${origin}/shared/\\S+$`));
  } finally {
    await noJs.close();
  }
});
