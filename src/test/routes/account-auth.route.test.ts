import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as deleteAccount } from "@/pages/api/account/delete";
import { POST as signOut } from "@/pages/api/auth/signout";
import { expectLoggedCode, routeContext, spyOnConsoleError, stub } from "@/test/route-harness";

vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);
vi.mock("@/lib/supabase-admin", async () => (await import("@/test/route-harness")).supabaseAdminModule);

const signOutFailure = {
  error: { code: "unexpected_failure", status: 500, message: "auth down", name: "AuthApiError" },
};

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

// R6: a failed sign-out leaves the refresh token valid; it must reach the logs, not vanish.
describe("POST /api/auth/signout", () => {
  it("logs the sign-out error with its code and still redirects home", async () => {
    const log = spyOnConsoleError();
    stub.client.auth.signOut.mockResolvedValueOnce(signOutFailure);

    const response = await signOut(routeContext({ url: "/api/auth/signout" }));

    expect(response.headers.get("Location")).toBe("/");
    expectLoggedCode(log, "unexpected_failure");
  });
});

describe("POST /api/account/delete", () => {
  it("logs a failed sign-out after the account was deleted and keeps the deleted redirect", async () => {
    const log = spyOnConsoleError();
    stub.client.auth.signOut.mockResolvedValueOnce(signOutFailure);

    const response = await deleteAccount(routeContext({ url: "/api/account/delete", form: { confirm: "DELETE" } }));

    expect(stub.client.auth.admin.deleteUser).toHaveBeenCalledOnce();
    expect(response.headers.get("Location")).toBe("/?deleted=1");
    expectLoggedCode(log, "unexpected_failure");
  });
});
