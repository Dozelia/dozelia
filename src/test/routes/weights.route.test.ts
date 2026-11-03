import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as deleteWeight } from "@/pages/api/weights/delete";
import {
  expectErrorRedirect,
  expectLoggedCode,
  expectSuccessRedirect,
  routeContext,
  spyOnConsoleError,
  stub,
} from "@/test/route-harness";

vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);

const weightId = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

// R6: deleting nothing must never be reported as deleted.
describe("POST /api/weights/delete", () => {
  it("redirects with weight_invalid when no row was deleted", async () => {
    stub.rows("weight_entries", "delete", []);

    const response = await deleteWeight(routeContext({ url: "/api/weights/delete", form: { weight_id: weightId } }));

    expect(expectErrorRedirect(response, "/weight")).toBe("weight_invalid");
  });

  it("redirects with weight_delete_failed and logs the code when the delete fails", async () => {
    const log = spyOnConsoleError();
    stub.fail("weight_entries", "delete", { code: "XX000", message: "internal error" });

    const response = await deleteWeight(routeContext({ url: "/api/weights/delete", form: { weight_id: weightId } }));

    expect(expectErrorRedirect(response, "/weight")).toBe("weight_delete_failed");
    expectLoggedCode(log, "XX000");
  });

  it("redirects with weight_deleted when one row was deleted", async () => {
    stub.rows("weight_entries", "delete", [{ id: weightId }]);

    const response = await deleteWeight(routeContext({ url: "/api/weights/delete", form: { weight_id: weightId } }));

    expectSuccessRedirect(response, "/weight", "weight_deleted");
  });
});
