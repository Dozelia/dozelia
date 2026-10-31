import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Pins the S-47 outcome in the source: dose log and cycle status first, then plan, nausea toggle, history;
// and no required safety notice inside a collapsible or a skeleton.
const source = readFileSync(join(process.cwd(), "src/pages/dashboard.astro"), "utf8");
const template = source.slice(source.indexOf("\n---\n", 4) + 5);

const NOTICES = [
  "CYCLE_DISCLAIMER",
  "LONG_GAP_WARNING",
  "MEAL_PLAN_DISCLAIMER",
  "PROTEIN_RULE.source",
  "PROTEIN_RULE.referenceIntake",
  "PROTEIN_CARD_NOTES.adjustedWeight",
  "PROTEIN_CARD_NOTES.notReviewed",
  "PROTEIN_GUARD.capNote",
  "proteinTarget.message",
];

function indexesOf(haystack: string, needle: string): number[] {
  const found: number[] = [];
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) found.push(i);
  return found;
}

// [start, end) of every <details>...</details> block (handles nesting).
function detailsRanges(text: string): [number, number][] {
  const ranges: [number, number][] = [];
  const stack: number[] = [];
  for (const m of text.matchAll(/<details\b|<\/details>/g)) {
    if (m[0] === "</details>") {
      const start = stack.pop();
      if (start !== undefined) ranges.push([start, m.index + m[0].length]);
    } else stack.push(m.index);
  }
  return ranges;
}

describe("dashboard hierarchy", () => {
  it("renders dose log, cycle, plan, nausea toggle and history in that order", () => {
    const order = ["<DoseLogForm", "data-cycle", "data-plan", "data-nausea-form", "<DoseHistory"].map((marker) => {
      const index = template.indexOf(marker);
      expect(index, `${marker} missing`).toBeGreaterThan(-1);
      return index;
    });
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(new Set(order).size).toBe(order.length);
  });

  it("places the dose row before the weight prompt and the plan", () => {
    const row = template.indexOf("data-dose-row");
    expect(row).toBeGreaterThan(-1);
    expect(row).toBeLessThan(template.indexOf("{showWeightPrompt"));
    expect(template.indexOf("{showWeightPrompt")).toBeLessThan(template.indexOf("data-plan"));
  });

  it("keeps the nausea form outside the plan card", () => {
    const planStart = template.indexOf("data-plan");
    const planEnd = template.indexOf("</Card>", template.indexOf('proteinTarget?.kind === "withheld"'));
    const form = template.indexOf("data-nausea-form");
    expect(form).toBeGreaterThan(planEnd);
    expect(planEnd).toBeGreaterThan(planStart);
  });

  it.each(NOTICES)("renders %s and never inside a <details>", (notice) => {
    const hits = indexesOf(template, notice);
    expect(hits.length, `${notice} not rendered`).toBeGreaterThan(0);
    const ranges = detailsRanges(template);
    for (const hit of hits) {
      expect(
        ranges.some(([start, end]) => hit > start && hit < end),
        `${notice} sits inside a <details>`,
      ).toBe(false);
    }
  });

  it.each(NOTICES)("does not mark the element of %s as data-skeleton", (notice) => {
    for (const hit of indexesOf(template, notice)) {
      // Walk back to the nearest opening tag that is not a closing tag and test its attributes.
      let cursor = hit;
      let tag = "";
      while (cursor > 0) {
        cursor = template.lastIndexOf("<", cursor - 1);
        const end = template.indexOf(">", cursor);
        const candidate = template.slice(cursor, end + 1);
        if (!candidate.startsWith("</") && !candidate.startsWith("<a ") && !candidate.startsWith("<strong")) {
          tag = candidate;
          break;
        }
      }
      expect(tag, `${notice} element is a skeleton`).not.toContain("data-skeleton");
    }
  });
});
