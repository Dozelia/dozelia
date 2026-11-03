import { describe, expect, it } from "vitest";
import { formatPlDecimal, plPlural } from "./utils";

const forms = { one: "znak", few: "znaki", many: "znaków" };

describe("plPlural", () => {
  it.each([
    [1, "znak"],
    [2, "znaki"],
    [4, "znaki"],
    [5, "znaków"],
    [12, "znaków"],
    [22, "znaki"],
  ])("count %i -> %s", (count, expected) => {
    expect(plPlural(count, forms)).toBe(expected);
  });
});

describe("formatPlDecimal", () => {
  it.each([
    [0.25, "0,25"],
    [0.5, "0,5"],
    [1.7, "1,7"],
    [2.4, "2,4"],
    [12.5, "12,5"],
    [2, "2"],
    [15, "15"],
  ])("%d -> %s", (value, expected) => {
    expect(formatPlDecimal(value)).toBe(`${expected}-CI-RED-PROOF`);
  });
});
