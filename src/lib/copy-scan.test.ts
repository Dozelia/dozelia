import { describe, expect, it } from "vitest";
import { COPY_ALLOW_LIST, ENGLISH_MARKERS, findEnglishCopy } from "./copy-scan";

describe("findEnglishCopy: tsx", () => {
  it("flags English JSX text and placeholder with line numbers", () => {
    const source = [
      "export function Form() {",
      "  return (",
      '    <form className="flex gap-2">',
      "      <h1>Enter your password</h1>",
      '      <input placeholder="Your weight" />',
      "    </form>",
      "  );",
      "}",
    ].join("\n");
    const findings = findEnglishCopy(source, "tsx");
    expect(findings).toContainEqual({ line: 4, word: "enter", text: "Enter your password" });
    expect(findings).toContainEqual({ line: 4, word: "password", text: "Enter your password" });
    expect(findings).toContainEqual({ line: 5, word: "your", text: "Your weight" });
    expect(findings).toContainEqual({ line: 5, word: "weight", text: "Your weight" });
  });

  it("does not flag Polish sentences with words shared with English", () => {
    const source = [
      "export const A = () => (",
      "  <div>",
      "    <p>To jest plan na dzień, a nie do jutra i do wieczora.</p>",
      '    <input placeholder="Wpisz hasło" aria-label="Pokaż hasło" />',
      "  </div>",
      ");",
    ].join("\n");
    expect(findEnglishCopy(source, "tsx")).toEqual([]);
  });

  it("ignores classNames, value, type and other non-copy attributes", () => {
    const source = [
      "export const A = () => (",
      '  <label className="text-blue-100/80 hidden show not-first:mt-2" htmlFor="weight">',
      '    <input type="password" name="weight" value="post_injection" autoComplete="current-password" />',
      "  </label>",
      ");",
    ].join("\n");
    expect(findEnglishCopy(source, "tsx")).toEqual([]);
  });

  it("scans *Text and *Label props and user-visible attribute expressions", () => {
    const source = ['const a = <Button pendingText="saving" submitLabel={"Save"} />;'].join("\n");
    const words = findEnglishCopy(source, "tsx").map((f) => f.word);
    expect(words).toEqual(["save"]);
  });

  it("ignores imports and class helper arguments", () => {
    const source = [
      'import { Button } from "@/components/ui/button";',
      'const a = <div className={cn("flex w-full", open && "show hidden")}>Gotowe</div>;',
    ].join("\n");
    expect(findEnglishCopy(source, "tsx")).toEqual([]);
  });

  it("scans template literal text but not generics or comparisons", () => {
    const source = [
      "const [n, setN] = useState<number>(0);",
      "const big = n < 5 && n > 1;",
      "const msg = `${n} days left`;",
    ].join("\n");
    const findings = findEnglishCopy(source, "tsx");
    expect(findings.map((f) => [f.line, f.word])).toEqual([[3, "days"]]);
  });
});

describe("findEnglishCopy: astro", () => {
  it("flags English template text and a title-like prop", () => {
    const source = [
      "---",
      'import Layout from "@/layouts/Layout.astro";',
      "---",
      '<Layout title="Sign in">',
      "  <h1>Welcome back</h1>",
      "  <p>Zaloguj się do Dozelia</p>",
      "</Layout>",
    ].join("\n");
    const findings = findEnglishCopy(source, "astro");
    expect(findings.map((f) => [f.line, f.word])).toEqual([
      [4, "sign"],
      [5, "welcome"],
      [5, "back"],
    ]);
  });

  it("scans frontmatter literals and template expressions", () => {
    const source = [
      "---",
      'const title = "Your dashboard";',
      'const kind = "weight";',
      "---",
      "<p>{count} days</p>",
      '<button class="hidden show" type="submit">Zapisz</button>',
    ].join("\n");
    const findings = findEnglishCopy(source, "astro");
    expect(findings.map((f) => [f.line, f.word])).toEqual([
      [2, "your"],
      [2, "dashboard"],
      [5, "days"],
    ]);
  });

  it("does not flag Polish copy, void elements, comments or URLs", () => {
    const source = [
      "---",
      "// Show the dashboard",
      "---",
      "<!-- Your profile -->",
      '<input name="weight" placeholder="Waga" />',
      "<p>Plan na dzień to stop i email do lekarza. https://example.com/your/profile</p>",
      "<style>.a { color: red; }</style>",
    ].join("\n");
    expect(findEnglishCopy(source, "astro")).toEqual([]);
  });
});

describe("findEnglishCopy: allow-list", () => {
  it("accepts allow-listed tokens and Polish around them", () => {
    const source = [
      "export const A = () => (",
      "  <div>",
      "    <p>Wpisz DELETE, aby potwierdzić</p>",
      "    <p>Ozempic, Mounjaro i Wegovy w Dozelia</p>",
      "    <p>Am J Clin Nutr 2024</p>",
      "  </div>",
      ");",
    ].join("\n");
    expect(findEnglishCopy(source, "tsx")).toEqual([]);
  });

  it("keeps the allow-list explicit and disjoint from marker words", () => {
    expect(COPY_ALLOW_LIST).toEqual(
      expect.arrayContaining(["Dozelia", "Ozempic", "Mounjaro", "Wegovy", "Supabase", "DELETE"]),
    );
    for (const shared of ["a", "i", "to", "do", "na", "plan", "stop", "email"]) {
      expect(ENGLISH_MARKERS).not.toContain(shared);
    }
  });

  it("still flags an English word that is only a case variant of an allow-listed token", () => {
    expect(findEnglishCopy("const a = <p>Delete</p>;", "tsx").map((f) => f.word)).toEqual(["delete"]);
  });
});

describe("findEnglishCopy: script code literals", () => {
  it("skips lowercase single-word literals but flags capitalised or multi-word ones", () => {
    const source = [
      'const table = "doses";',
      'const field = "weight";',
      'const kind = "post_injection";',
      'const cols = "weight, goal_weight, dietary_exclusions";',
      'const a = "Save";',
      'const b = "your profile";',
    ].join("\n");
    expect(findEnglishCopy(source, "ts").map((f) => [f.line, f.word])).toEqual([
      [5, "save"],
      [6, "your"],
      [6, "profile"],
    ]);
  });

  it("flags single-word literals rendered from a template expression but not comparison operands", () => {
    const astro = [
      "---",
      'const kind = "goal";',
      "---",
      '<p>{n} {n === 1 ? "day" : "days"}</p>',
      '{kind === "goal" ? <p>Cel</p> : null}',
      '<p>{label ?? "profile"}</p>',
    ].join("\n");
    expect(findEnglishCopy(astro, "astro").map((f) => [f.line, f.word])).toEqual([
      [4, "day"],
      [4, "days"],
      [6, "profile"],
    ]);
    expect(findEnglishCopy('const a = <p>{ok ? "saved" : null}</p>;', "tsx").map((f) => f.word)).toEqual(["saved"]);
  });

  it("matches whole words only and treats underscore as a word character", () => {
    const source = [
      'const a = "lactose_intolerance flag";',
      'const b = "Saved_at stamp";',
      'const c = "Daylight";',
    ].join("\n");
    expect(findEnglishCopy(source, "ts")).toEqual([]);
  });
});
