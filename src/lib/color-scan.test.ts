import { describe, expect, it } from "vitest";
import { LEGACY_LITERAL_COLOR_UTILITIES, findHardCodedColors } from "./color-scan";

const matches = (source: string) => findHardCodedColors(source).map((f) => f.match);

describe("findHardCodedColors: flags", () => {
  it("flags a palette class with variant and opacity", () => {
    expect(matches('<div class="flex hover:bg-red-900/40">x</div>')).toEqual(["hover:bg-red-900/40"]);
  });

  it("flags white and black utilities with and without opacity", () => {
    expect(matches('<p class="text-white border-white/10 bg-black">x</p>')).toEqual([
      "text-white",
      "border-white/10",
      "bg-black",
    ]);
  });

  it("flags gradient stops and stacked variants", () => {
    expect(matches('<div className="bg-gradient-to-b from-blue-200 dark:to-slate-950">x</div>')).toEqual([
      "from-blue-200",
      "dark:to-slate-950",
    ]);
  });

  it("flags arbitrary colour values", () => {
    expect(matches('<div class="bg-[#0a0e1a] text-[rgb(1,2,3)] border-[oklch(0.5_0.1_20)]">x</div>')).toEqual([
      "bg-[#0a0e1a]",
      "text-[rgb(1,2,3)]",
      "border-[oklch(0.5_0.1_20)]",
    ]);
  });

  it("flags hex and rgb() inside a <style> block", () => {
    const source = [
      "<div>x</div>",
      "<style>",
      "  .a { color: #fff; }",
      "  .b { background: rgb(0 0 0); }",
      "</style>",
    ].join("\n");
    expect(findHardCodedColors(source)).toEqual([
      { line: 3, match: "#fff" },
      { line: 4, match: "rgb(" },
    ]);
  });

  it("flags literal colours inside style attributes", () => {
    expect(matches('<div style="color: #ff0000; background: hsl(0 0% 0%)">x</div>')).toEqual(["#ff0000", "hsl("]);
  });

  it("flags the legacy literal utilities", () => {
    expect(LEGACY_LITERAL_COLOR_UTILITIES).toContain("bg-cosmic");
    expect(matches('<main class="min-h-screen bg-cosmic">x</main>')).toEqual(["bg-cosmic"]);
  });

  it("reports 1-based line numbers", () => {
    const source = ["<div>", '  <p class="p-2">ok</p>', '  <p class="text-red-500">bad</p>', "</div>"].join("\n");
    expect(findHardCodedColors(source)).toEqual([{ line: 3, match: "text-red-500" }]);
  });
});

describe("findHardCodedColors: does not flag", () => {
  it("passes token classes including functional ones with opacity", () => {
    const source =
      '<div class="bg-card text-warning border-border/50 bg-success/10 text-destructive hover:bg-accent text-foreground">x</div>';
    expect(findHardCodedColors(source)).toEqual([]);
  });

  it("passes transparent, current and inherit", () => {
    expect(findHardCodedColors('<p class="text-transparent bg-transparent border-current text-inherit">x</p>')).toEqual(
      [],
    );
  });

  it("passes a #fragment in href", () => {
    expect(findHardCodedColors('<a href="#add">Dodaj</a><a href="#fff">x</a>')).toEqual([]);
  });

  it("passes token classes that resemble palette names", () => {
    expect(findHardCodedColors('<div class="bg-card-foreground text-red bg-redacted text-white-ish">x</div>')).toEqual(
      [],
    );
  });

  it("passes colour words in plain copy", () => {
    expect(findHardCodedColors("<p>Czerwony, red and white wine, black tea</p>")).toEqual([]);
  });

  it("matches whole class tokens only", () => {
    expect(findHardCodedColors('<div class="text-whitespace-nowrap bg-cosmic-foo my-text-white">x</div>')).toEqual([]);
  });

  it("flags named CSS colours in style regions but not keywords or tokens", () => {
    expect(findHardCodedColors("<style>\n.a { color: white; }\n</style>")).toEqual([
      { line: 2, match: "color: white" },
    ]);
    expect(findHardCodedColors('<div style="background: red">x</div>')).toHaveLength(1);
    expect(
      findHardCodedColors("<style>.a { color: var(--info); background: transparent; border-color: inherit; }</style>"),
    ).toEqual([]);
  });
});
