import { test } from "node:test";
import assert from "node:assert/strict";
import { parseReview, publish, type PublishOptions } from "./publish.ts";
import { COMMENT_MARKER } from "./github.ts";
import type { Review } from "./review-schema.ts";

const review: Review = {
  domainCorrectness: 8,
  dataIsolation: 8,
  errorVisibility: 8,
  testRiskCoverage: 8,
  conventions: 8,
  simplicity: 8,
  summary: "Bez uwag.",
  verdict: "pass",
  meta: { model: "z-ai/glm-5.3", effort: "medium", inputTokens: 10, outputTokens: 5, costUsd: 0.001 },
};

const options: PublishOptions = {
  review,
  token: "secret-token",
  repository: "owner/repo",
  prNumber: "12",
  headSha: "abcdef1234567890",
  apiUrl: "https://api.example.test",
};

interface Call {
  method: string;
  path: string;
  body: unknown;
  headers: Record<string, string>;
}

type Route = (call: Call) => Response | undefined;

// A stubbed fetch: each call is recorded; the first route that returns a Response answers it, otherwise 2xx defaults.
function stubFetch(routes: Route[] = []) {
  const calls: Call[] = [];
  const impl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const call: Call = {
      method: init?.method ?? "GET",
      path: url.pathname + url.search,
      body: typeof init?.body === "string" ? JSON.parse(init.body) : undefined,
      headers: (init?.headers ?? {}) as Record<string, string>,
    };
    calls.push(call);
    for (const route of routes) {
      const response = route(call);
      if (response) return response;
    }
    if (call.method === "GET") return Response.json([]);
    if (call.method === "POST" && call.path.endsWith("/comments")) return Response.json({ id: 999 }, { status: 201 });
    return Response.json({}, { status: call.method === "POST" ? 201 : 200 });
  }) as typeof fetch;
  return { impl, calls };
}

const commentsPath = "/repos/owner/repo/issues/12/comments?per_page=100";

test("creates the comment when no marker comment exists", async () => {
  const { impl, calls } = stubFetch([
    (c) => (c.method === "GET" ? Response.json([{ id: 1, body: "unrelated" }]) : undefined),
  ]);
  const result = await publish(options, impl);
  assert.equal(result.commentAction, "created");
  assert.equal(result.commentId, 999);
  const post = calls.find((c) => c.method === "POST" && c.path === "/repos/owner/repo/issues/12/comments");
  assert.ok(post);
  assert.ok((post.body as { body: string }).body.startsWith(COMMENT_MARKER));
  assert.ok(!calls.some((c) => c.method === "PATCH"));
});

test("edits the existing marker comment instead of creating a second one", async () => {
  const { impl, calls } = stubFetch([
    (c) =>
      c.method === "GET"
        ? Response.json([
            { id: 1, body: "unrelated" },
            { id: 42, body: `${COMMENT_MARKER}\nold review` },
          ])
        : undefined,
  ]);
  const result = await publish(options, impl);
  assert.deepEqual([result.commentAction, result.commentId], ["updated", 42]);
  assert.ok(calls.some((c) => c.method === "PATCH" && c.path === "/repos/owner/repo/issues/comments/42"));
  assert.ok(!calls.some((c) => c.method === "POST" && c.path.endsWith("/issues/12/comments")));
});

test("follows the Link header to find the marker comment on a later page", async () => {
  const page2 = "https://api.example.test/repositories/1/issues/12/comments?per_page=100&page=2";
  const { impl, calls } = stubFetch([
    (c) =>
      c.method === "GET" && c.path === commentsPath
        ? Response.json([{ id: 1, body: "unrelated" }], { headers: { link: `<${page2}>; rel="next", <${page2}>; rel="last"` } })
        : undefined,
    (c) => (c.method === "GET" ? Response.json([{ id: 77, body: COMMENT_MARKER }]) : undefined),
  ]);
  const result = await publish(options, impl);
  assert.deepEqual([result.commentAction, result.commentId], ["updated", 77]);
  assert.equal(calls.filter((c) => c.method === "GET").length, 2);
});

test("ensures both labels, adds the verdict label and removes the others with an encoded name", async () => {
  const { impl, calls } = stubFetch();
  await publish({ ...options, review: { ...review, verdict: "fail" } }, impl);
  const created = calls.filter((c) => c.method === "POST" && c.path === "/repos/owner/repo/labels");
  assert.deepEqual(
    created.map((c) => (c.body as { name: string; color: string }).color),
    ["0E8A16", "B60205"],
  );
  const added = calls.find((c) => c.method === "POST" && c.path === "/repos/owner/repo/issues/12/labels");
  assert.deepEqual(added?.body, { labels: ["ai-cr:failed"] });
  assert.deepEqual(
    calls.filter((c) => c.method === "DELETE").map((c) => c.path),
    ["/repos/owner/repo/issues/12/labels/ai-cr%3Apassed", "/repos/owner/repo/issues/12/labels/ai-cr%3Areview"],
  );
});

test("sends the token and the GitHub API headers", async () => {
  const { impl, calls } = stubFetch();
  await publish(options, impl);
  for (const call of calls) {
    assert.equal(call.headers.Authorization, "Bearer secret-token");
    assert.equal(call.headers.Accept, "application/vnd.github+json");
    assert.equal(call.headers["X-GitHub-Api-Version"], "2022-11-28");
  }
});

test("tolerates 422 already_exists on label create and 404 on label remove", async () => {
  const { impl } = stubFetch([
    (c) =>
      c.method === "POST" && c.path === "/repos/owner/repo/labels"
        ? Response.json({ errors: [{ code: "already_exists" }] }, { status: 422 })
        : undefined,
    (c) => (c.method === "DELETE" ? Response.json({ message: "Label does not exist" }, { status: 404 }) : undefined),
  ]);
  const result = await publish(options, impl);
  assert.equal(result.added, "ai-cr:passed");
});

test("a 422 that is not already_exists fails", async () => {
  const { impl } = stubFetch([
    (c) =>
      c.method === "POST" && c.path === "/repos/owner/repo/labels"
        ? Response.json({ errors: [{ code: "invalid", field: "color" }] }, { status: 422 })
        : undefined,
  ]);
  await assert.rejects(publish(options, impl), /POST \/repos\/owner\/repo\/labels failed with 422/);
});

test("a failed comment lookup throws instead of creating a duplicate comment", async () => {
  const { impl, calls } = stubFetch([
    (c) => (c.method === "GET" ? new Response("Server Error", { status: 500 }) : undefined),
  ]);
  await assert.rejects(publish(options, impl), /GET \/repos\/owner\/repo\/issues\/12\/comments\?per_page=100 failed with 500/);
  assert.ok(!calls.some((c) => c.method === "POST" && c.path.endsWith("/comments")));
});

test("any other error status fails with method, path and status, without the token", async () => {
  const cases: [string, Route][] = [
    ["PATCH", (c) => (c.method === "PATCH" ? new Response("nope", { status: 403 }) : undefined)],
    ["POST", (c) => (c.method === "POST" && c.path.endsWith("/issues/12/labels") ? new Response("nope", { status: 403 }) : undefined)],
    ["DELETE", (c) => (c.method === "DELETE" ? new Response("nope", { status: 500 }) : undefined)],
  ];
  for (const [method, route] of cases) {
    const getExisting: Route = (c) => (c.method === "GET" ? Response.json([{ id: 5, body: COMMENT_MARKER }]) : undefined);
    const { impl } = stubFetch([route, getExisting]);
    await assert.rejects(publish(options, impl), (error: Error) => {
      assert.match(error.message, new RegExp(`^GitHub ${method} /repos/owner/repo/\\S+ failed with \\d{3}: nope`));
      assert.ok(!error.message.includes("secret-token"));
      return true;
    });
  }
});

test("parseReview accepts a complete review", () => {
  assert.equal(parseReview(JSON.stringify(review)).verdict, "pass");
});

test("parseReview rejects a bad verdict or a missing score", () => {
  assert.throws(() => parseReview(JSON.stringify({ ...review, verdict: "maybe" })), /verdict/);
  const { simplicity: _omit, ...withoutScore } = review;
  assert.throws(() => parseReview(JSON.stringify(withoutScore)), /simplicity/);
  assert.throws(() => parseReview("null"), /JSON object/);
});
