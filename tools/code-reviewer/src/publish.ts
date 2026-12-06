// Publishes a review JSON to a pull request over the GitHub REST API (no gh CLI: CI installs nothing extra).
// One comment, found by its hidden marker and edited in place; the verdict label set; ai-cr:review removed.
//
//   REVIEW_FILE=review.json GITHUB_TOKEN=… GITHUB_REPOSITORY=owner/repo PR_NUMBER=12 HEAD_SHA=… npm run publish
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { SCORE_KEYS, type Review } from "./review-schema.ts";
import { COMMENT_MARKER, LABELS, buildComment, labelChanges } from "./github.ts";

export interface PublishOptions {
  review: Review;
  token: string;
  repository: string;
  prNumber: string;
  headSha: string;
  apiUrl: string;
}

export interface PublishResult {
  commentId: number;
  commentAction: "created" | "updated";
  added: string;
  removed: string[];
}

const REQUIRED_ENV = ["REVIEW_FILE", "GITHUB_TOKEN", "GITHUB_REPOSITORY", "PR_NUMBER", "HEAD_SHA"] as const;

// Minimal shape check so a broken review file fails loudly instead of posting garbage.
export function parseReview(text: string): Review {
  const value = JSON.parse(text) as Partial<Review> | null;
  if (value === null || typeof value !== "object") throw new Error("Review file is not a JSON object.");
  if (value.verdict !== "pass" && value.verdict !== "fail") {
    throw new Error(`Review verdict must be "pass" or "fail"; got ${JSON.stringify(value.verdict)}.`);
  }
  for (const key of SCORE_KEYS) {
    if (typeof value[key] !== "number") throw new Error(`Review score ${key} is missing or not a number.`);
  }
  if (typeof value.summary !== "string") throw new Error("Review summary is missing.");
  if (value.meta === null || typeof value.meta !== "object") throw new Error("Review meta is missing.");
  return value as Review;
}

function nextPageUrl(link: string | null): string | null {
  if (!link) return null;
  for (const part of link.split(",")) {
    const match = part.match(/<([^>]+)>\s*;\s*rel="next"/);
    if (match) return match[1];
  }
  return null;
}

export async function publish(options: PublishOptions, fetchImpl: typeof fetch): Promise<PublishResult> {
  const base = options.apiUrl.replace(/\/$/, "");
  const repo = `/repos/${options.repository}`;
  const issue = `${repo}/issues/${options.prNumber}`;

  async function call(method: string, pathOrUrl: string, body?: unknown): Promise<Response> {
    const url = pathOrUrl.startsWith("http") ? pathOrUrl : base + pathOrUrl;
    return fetchImpl(url, {
      method,
      headers: {
        Authorization: `Bearer ${options.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  async function fail(method: string, pathOrUrl: string, response: Response, text?: string): Promise<never> {
    const path = pathOrUrl.startsWith(base) ? pathOrUrl.slice(base.length) : pathOrUrl;
    const snippet = (text ?? (await response.text())).slice(0, 300);
    throw new Error(`GitHub ${method} ${path} failed with ${response.status}: ${snippet}`);
  }

  async function request(method: string, pathOrUrl: string, body?: unknown): Promise<Response> {
    const response = await call(method, pathOrUrl, body);
    if (!response.ok) await fail(method, pathOrUrl, response);
    return response;
  }

  // 1. Both verdict labels exist; 422 with "already_exists" means the label is already there. Any other 422
  // (a validation error) still fails.
  for (const label of [LABELS.passed, LABELS.failed]) {
    const path = `${repo}/labels`;
    const response = await call("POST", path, label);
    if (response.ok) continue;
    const text = await response.text();
    if (response.status !== 422 || !text.includes("already_exists")) await fail("POST", path, response, text);
  }

  // 2. Find the marker comment across all pages; a failed lookup throws instead of creating a duplicate.
  let existingId: number | null = null;
  let page: string | null = `${issue}/comments?per_page=100`;
  while (page !== null && existingId === null) {
    const response = await request("GET", page);
    const comments = (await response.json()) as { id: number; body?: string | null }[];
    existingId = comments.find((comment) => comment.body?.includes(COMMENT_MARKER))?.id ?? null;
    page = nextPageUrl(response.headers.get("link"));
  }

  const body = buildComment(options.review, { sha: options.headSha });
  let commentId: number;
  let commentAction: PublishResult["commentAction"];
  if (existingId !== null) {
    await request("PATCH", `${repo}/issues/comments/${existingId}`, { body });
    commentId = existingId;
    commentAction = "updated";
  } else {
    const response = await request("POST", `${issue}/comments`, { body });
    commentId = ((await response.json()) as { id: number }).id;
    commentAction = "created";
  }

  // 3. Verdict label on, the others off; 404 on remove means the label was not on the PR.
  const { add, remove } = labelChanges(options.review.verdict);
  await request("POST", `${issue}/labels`, { labels: [add] });
  for (const name of remove) {
    const path = `${issue}/labels/${encodeURIComponent(name)}`;
    const response = await call("DELETE", path);
    if (!response.ok && response.status !== 404) await fail("DELETE", path, response);
  }

  return { commentId, commentAction, added: add, removed: remove };
}

async function main(): Promise<void> {
  const env = process.env;
  const missing = REQUIRED_ENV.find((name) => !env[name]);
  if (missing) {
    console.error(`${missing} is not set.`);
    process.exit(1);
  }
  const review = parseReview(await readFile(env.REVIEW_FILE!, "utf8"));
  const result = await publish(
    {
      review,
      token: env.GITHUB_TOKEN!,
      repository: env.GITHUB_REPOSITORY!,
      prNumber: env.PR_NUMBER!,
      headSha: env.HEAD_SHA!,
      apiUrl: env.GITHUB_API_URL || "https://api.github.com",
    },
    fetch,
  );
  console.error(
    `Comment ${result.commentAction} (id ${result.commentId}); label ${result.added} added, ` +
      `${result.removed.join(", ")} removed if present.`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main();
}
