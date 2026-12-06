import { beforeEach, describe, expect, it } from "vitest";
import { stub, type FilterMatcher } from "@/test/route-harness";

const DAY = "2026-01-15";
const failure = { code: "XX000", message: "internal error" };

const limitOne: FilterMatcher = (filters) => filters.some(([name, value]) => name === "limit" && value === 1);
const sinceDay: FilterMatcher = (filters) => filters.some(([name]) => name === "gte");

// Shaped like latestDoseQuery / doseHistoryQuery: same table, told apart only by the limit.
function latestDose() {
  return stub.client.from("doses").select("id").order("dose_date", { ascending: false }).limit(1).maybeSingle();
}
function doseHistory() {
  return stub.client.from("doses").select("id").order("dose_date", { ascending: false }).limit(53);
}
// Shaped like nauseaTodayQuery / nauseaSinceQuery: same table, eq vs gte on day_date.
function nauseaToday() {
  return stub.client.from("nausea_days").select("day_date").eq("day_date", DAY);
}
function nauseaSince() {
  return stub.client.from("nausea_days").select("day_date").gte("day_date", DAY).order("day_date");
}

beforeEach(() => {
  stub.reset();
});

describe("route harness: a matched result reaches only the matching read", () => {
  it("fails the limit(1) doses read and leaves the other doses read on the table-level result", async () => {
    const history = [{ id: "a" }, { id: "b" }];
    stub.rows("doses", "select", history);
    stub.fail("doses", "select", failure, limitOne);

    const [latest, all] = await Promise.all([latestDose(), doseHistory()]);

    expect(latest).toEqual({ data: null, error: failure });
    expect(all).toEqual({ data: history, error: null });
  });

  it("matches on filters, not call order", async () => {
    stub.fail("doses", "select", failure, limitOne);

    const [all, latest] = await Promise.all([doseHistory(), latestDose()]);

    expect(all).toEqual({ data: [], error: null });
    expect(latest.error).toEqual(failure);
  });

  it("fails the gte nausea_days read and not the eq read", async () => {
    stub.fail("nausea_days", "select", failure, sinceDay);

    const [today, since] = await Promise.all([nauseaToday(), nauseaSince()]);

    expect(today).toEqual({ data: [], error: null });
    expect(since).toEqual({ data: null, error: failure });
    expect(stub.calls.map((call) => call.filters)).toEqual([
      [["eq", "day_date", DAY]],
      [
        ["gte", "day_date", DAY],
        ["order", "day_date"],
      ],
    ]);
  });

  it("fills the matched read with rows", async () => {
    stub.rows("nausea_days", "select", [{ day_date: DAY }], sinceDay);

    expect((await nauseaSince()).data).toEqual([{ day_date: DAY }]);
    expect((await nauseaToday()).data).toEqual([]);
  });

  it("reset clears the matchers", async () => {
    stub.fail("doses", "select", failure, limitOne);
    stub.reset();

    expect((await latestDose()).error).toBeNull();
  });
});
