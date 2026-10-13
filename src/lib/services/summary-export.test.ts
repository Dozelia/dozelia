import { describe, expect, it } from "vitest";
import { buildSummaryCsv, fetchAllRows, formatCsvWeightKg, summaryCsvFileName } from "./summary-export";

describe("buildSummaryCsv", () => {
  it("starts with a BOM and the header, then one row per event in date order", () => {
    const csv = buildSummaryCsv(
      [{ dose_date: "2026-10-06", drug: "mounjaro" }],
      [{ entry_date: "2026-10-06", weight_kg: 82.5 }],
      ["2026-10-07"],
    );
    expect(csv).toBe(
      "﻿rodzaj;data;lek;waga_kg\r\ndawka;2026-10-06;Mounjaro;\r\nwaga;2026-10-06;;82,5\r\nnudności;2026-10-07;;\r\n",
    );
  });

  it("orders by date across kinds and keeps same-date dose input order", () => {
    const csv = buildSummaryCsv(
      [
        { dose_date: "2026-10-08", drug: "ozempic" },
        { dose_date: "2026-10-08", drug: "mounjaro" },
      ],
      [{ entry_date: "2026-10-01", weight_kg: 90 }],
      ["2026-10-08", "2026-10-02"],
    );
    const lines = csv.split("\r\n");
    expect(lines.slice(1, 6)).toEqual([
      "waga;2026-10-01;;90,0",
      "nudności;2026-10-02;;",
      "dawka;2026-10-08;Ozempic;",
      "dawka;2026-10-08;Mounjaro;",
      "nudności;2026-10-08;;",
    ]);
  });

  it("quotes fields containing a separator, quote or line break and doubles quotes (RFC 4180)", () => {
    const csv = buildSummaryCsv([], [], ["a;b", 'say "hi"', "x\ny"]);
    expect(csv.split("\r\n").slice(1, 4)).toEqual(['nudności;"a;b";;', 'nudności;"say ""hi""";;', 'nudności;"x\ny";;']);
  });

  it("returns only BOM and header for empty input", () => {
    expect(buildSummaryCsv([], [], [])).toBe("﻿rodzaj;data;lek;waga_kg\r\n");
  });
});

describe("formatCsvWeightKg", () => {
  it("uses a comma and one decimal", () => {
    expect(formatCsvWeightKg(82.5)).toBe("82,5");
    expect(formatCsvWeightKg(82)).toBe("82,0");
    expect(formatCsvWeightKg(31.5)).toBe("31,5");
  });
});

describe("summaryCsvFileName", () => {
  it("embeds the date", () => {
    expect(summaryCsvFileName("2026-10-13")).toBe("dozelia-podsumowanie-2026-10-13.csv");
  });
});

describe("fetchAllRows", () => {
  const pager = (pages: number[][]) => {
    let call = 0;
    return () => Promise.resolve({ data: pages[call++] ?? [], error: null });
  };

  it("reads across pages including a short middle page and stops on an empty page", async () => {
    const result = await fetchAllRows(pager([[1, 2, 3], [4], [5, 6], []]), 3);
    expect(result).toEqual({ rows: [1, 2, 3, 4, 5, 6], error: null });
  });

  it("passes the running offset as the range", async () => {
    const ranges: [number, number][] = [];
    await fetchAllRows((from, to) => {
      ranges.push([from, to]);
      return Promise.resolve({ data: ranges.length === 1 ? [1, 2] : [], error: null });
    }, 1000);
    expect(ranges).toEqual([
      [0, 999],
      [2, 1001],
    ]);
  });

  it("returns the error of a failing page and no rows", async () => {
    let call = 0;
    const result = await fetchAllRows(() =>
      Promise.resolve(
        call++ === 0 ? { data: [1], error: null } : { data: null, error: { code: "42P01", message: "boom" } },
      ),
    );
    expect(result).toEqual({ rows: null, error: { code: "42P01", message: "boom" } });
  });

  it("fails when the page bound is exceeded", async () => {
    const result = await fetchAllRows(() => Promise.resolve({ data: [1], error: null }), 1, 3);
    expect(result.rows).toBeNull();
    expect(result.error?.code).toBe("export_too_large");
  });
});
