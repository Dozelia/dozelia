import { AuthSessionMissingError } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { onRequest } from "@/middleware";
import { expectLoggedCode, routeContext, spyOnConsoleError, stub } from "@/test/route-harness";

vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);
// Virtual Astro module: the real defineMiddleware only returns its argument.
vi.mock("astro:middleware", () => ({ defineMiddleware: (handler: unknown) => handler }));

const next = () => Promise.resolve(new Response("page"));

function protectedRequest() {
  return routeContext({ url: "/dashboard", method: "GET", user: null });
}

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

// R6 / audit D2: an auth outage must be distinguishable from "not signed in" in the logs.
describe("middleware", () => {
  it("logs a failed getUser() with its code and still sends the visitor to sign-in", async () => {
    const log = spyOnConsoleError();
    stub.client.auth.getUser.mockResolvedValueOnce({
      data: { user: null },
      error: { code: "unexpected_failure", status: 500, message: "auth down", name: "AuthRetryableFetchError" },
    });

    const response = await onRequest(protectedRequest(), next);

    expect(response instanceof Response ? response.headers.get("Location") : null).toBe("/auth/signin");
    expectLoggedCode(log, "unexpected_failure");
  });

  it("logs nothing when there is simply no session", async () => {
    const log = spyOnConsoleError();
    stub.client.auth.getUser.mockResolvedValueOnce({ data: { user: null }, error: new AuthSessionMissingError() });

    const response = await onRequest(protectedRequest(), next);

    expect(response instanceof Response ? response.headers.get("Location") : null).toBe("/auth/signin");
    expect(log).not.toHaveBeenCalled();
  });
});
