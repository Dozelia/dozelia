import type { Page } from "@playwright/test";

// Every Astro island on the page has hydrated once no `astro-island[ssr]` is left. A React island drops input typed
// before it hydrates; wait for this once before filling a form that creates data, instead of retrying the submit.
export async function waitForIslands(page: Page): Promise<void> {
  await page.waitForFunction(() => !document.querySelector("astro-island[ssr]"));
}
