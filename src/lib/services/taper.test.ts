import { describe, expect, it } from "vitest";
import { TAPER_DISCLAIMER } from "@/lib/services/taper";

describe("TAPER_DISCLAIMER", () => {
  it("pins the required placeholder-schedule notice wording", () => {
    expect(TAPER_DISCLAIMER.heading).toBe("Tylko informacyjnie — to nie jest porada medyczna.");
    expect(TAPER_DISCLAIMER.body).toBe(
      "To przykładowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek.",
    );
  });
});
