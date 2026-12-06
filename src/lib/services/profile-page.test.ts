// The /profile load step: "no row yet" (PGRST116) is the empty form, any other read error is a failure.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createClient } from "@/lib/supabase";
import { expectLoggedCode, spyOnConsoleError, stub, TEST_USER_ID } from "@/test/route-harness";
import { loadProfile } from "./profile-page";

type Client = NonNullable<ReturnType<typeof createClient>>;

const DEFAULTS = {
  weight: null,
  goalWeight: null,
  dietaryExclusions: [],
  doctorAdvisedDifferentProtein: false,
};

function load() {
  return loadProfile(stub.client as unknown as Client, TEST_USER_ID);
}

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

describe("loadProfile", () => {
  it("returns the stored values", async () => {
    const log = spyOnConsoleError();
    stub.rows("profiles", "select", {
      weight: 80,
      goal_weight: 70,
      dietary_exclusions: ["gluten_free", "lactose_free"],
      doctor_advised_different_protein: true,
    });

    const result = await load();

    expect(result).toEqual({
      weight: 80,
      goalWeight: 70,
      dietaryExclusions: ["gluten_free", "lactose_free"],
      doctorAdvisedDifferentProtein: true,
      failed: false,
    });
    expect(log).not.toHaveBeenCalled();
  });

  it("reads only the given user's row", async () => {
    await load();

    const profileCalls = stub.calls.filter((call) => call.table === "profiles");
    expect(profileCalls).toHaveLength(1);
    expect(profileCalls[0].filters).toContainEqual(["eq", "id", TEST_USER_ID]);
  });

  it("no profile row yet (PGRST116) is the empty form, not a failure, and logs nothing", async () => {
    const log = spyOnConsoleError();
    stub.fail("profiles", "select", { code: "PGRST116", message: "JSON object requested, multiple (or no) rows" });

    const result = await load();

    expect(result).toEqual({ ...DEFAULTS, failed: false });
    expect(log).not.toHaveBeenCalled();
  });

  it("any other read error is flagged and logged with its code", async () => {
    const log = spyOnConsoleError();
    stub.fail("profiles", "select", { code: "XX000", message: "internal error" });

    const result = await load();

    expect(result).toEqual({ ...DEFAULTS, failed: true });
    expectLoggedCode(log, "XX000");
  });
});
