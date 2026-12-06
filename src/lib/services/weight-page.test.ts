// The /weight load step: a failed history read is a failure, an empty history is not.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { createClient } from "@/lib/supabase";
import { expectLoggedCode, spyOnConsoleError, stub } from "@/test/route-harness";
import { loadWeightHistory } from "./weight-page";

type Client = NonNullable<ReturnType<typeof createClient>>;

function load() {
  return loadWeightHistory(stub.client as unknown as Client);
}

beforeEach(() => {
  stub.reset();
  vi.restoreAllMocks();
});

describe("loadWeightHistory", () => {
  it("returns the entries, newest first with the change to the older entry", async () => {
    const log = spyOnConsoleError();
    stub.rows("weight_entries", "select", [
      { id: "w2", entry_date: "2026-10-15", weight_kg: 82.4 },
      { id: "w1", entry_date: "2026-10-08", weight_kg: 82.5 },
    ]);

    const result = await load();

    expect(result).toEqual({
      entries: [
        { id: "w2", entry_date: "2026-10-15", weight_kg: 82.4, change: -0.1 },
        { id: "w1", entry_date: "2026-10-08", weight_kg: 82.5, change: null },
      ],
      truncated: false,
      failed: false,
    });
    expect(log).not.toHaveBeenCalled();
  });

  it("an empty history is not a failure and logs nothing", async () => {
    const log = spyOnConsoleError();
    stub.rows("weight_entries", "select", []);

    const result = await load();

    expect(result).toEqual({ entries: [], truncated: false, failed: false });
    expect(log).not.toHaveBeenCalled();
  });

  it("a failed read is flagged and logged with its code", async () => {
    const log = spyOnConsoleError();
    stub.fail("weight_entries", "select", { code: "XX000", message: "internal error" });

    const result = await load();

    expect(result).toEqual({ entries: [], truncated: false, failed: true });
    expectLoggedCode(log, "XX000");
  });
});
