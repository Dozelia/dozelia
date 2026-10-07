import { describe, expect, it } from "vitest";
import { plPlural } from "./utils";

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
