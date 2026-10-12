import { describe, expect, it } from "vitest";
import { DRUGS } from "@/lib/drugs";
import { TAPER_DISCLAIMER, TAPER_LADDERS_MG, parseTaperDose } from "@/lib/services/taper";
import { formatPlDecimal } from "@/lib/utils";

describe("TAPER_DISCLAIMER", () => {
  it("pins the required placeholder-schedule notice wording", () => {
    expect(TAPER_DISCLAIMER.heading).toBe("Tylko informacyjnie — to nie jest porada medyczna.");
    expect(TAPER_DISCLAIMER.body).toBe(
      "To przykładowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek.",
    );
  });
});

describe("parseTaperDose", () => {
  it("round-trips every ladder dose through its dot form", () => {
    for (const drug of DRUGS) {
      for (const dose of TAPER_LADDERS_MG[drug]) {
        expect(parseTaperDose(drug, String(dose))).toBe(dose);
      }
    }
  });

  it("rejects the comma form, which is display-only", () => {
    expect(parseTaperDose("ozempic", "0,25")).toBeNull();
  });

  it("displays every ladder dose without a dot", () => {
    for (const drug of DRUGS) {
      for (const dose of TAPER_LADDERS_MG[drug]) {
        expect(formatPlDecimal(dose)).not.toContain(".");
      }
    }
  });
});
