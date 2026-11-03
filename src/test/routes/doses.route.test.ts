import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as createDose } from "@/pages/api/doses";
import {
  expectErrorRedirect,
  expectLoggedCode,
  expectSuccessRedirect,
  routeContext,
  spyOnConsoleError,
  stub,
} from "@/test/route-harness";

// Hoisted above the imports: the real module (and astro:env/server) is never loaded.
vi.mock("@/lib/supabase", async () => (await import("@/test/route-harness")).supabaseModule);

const validDose = { drug: "ozempic", dose_date: "2026-01-15" };

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

// R6: a failed save is never shown as saved, and the log keeps the database code.
describe("POST /api/doses", () => {
  it("redirects with save_failed and logs the code when the insert fails", async () => {
    const log = spyOnConsoleError();
    stub.fail("doses", "insert", { code: "XX000", message: "internal error" });

    const response = await createDose(routeContext({ url: "/api/doses", form: validDose }));

    expect(expectErrorRedirect(response, "/dashboard")).toBe("save_failed");
    expectLoggedCode(log, "XX000");
  });

  it("redirects with dose_duplicate and logs the code when the insert hits the duplicate guard", async () => {
    const log = spyOnConsoleError();
    stub.fail("doses", "insert", { code: "23505", message: "doses_same_drug_date" });

    const response = await createDose(routeContext({ url: "/api/doses", form: validDose }));

    expect(expectErrorRedirect(response, "/dashboard")).toBe("dose_duplicate");
    expectLoggedCode(log, "23505");
  });

  it("redirects with success when the insert succeeds", async () => {
    const response = await createDose(routeContext({ url: "/api/doses", form: validDose }));

    expectSuccessRedirect(response, "/dashboard", "1");
    expect(stub.calls).toEqual([{ table: "doses", operation: "insert", filters: [] }]);
  });
});
