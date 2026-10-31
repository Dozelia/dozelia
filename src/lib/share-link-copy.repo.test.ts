import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(process.cwd(), "src/pages/summary/share.astro"), "utf8");
const script = /<script>([\s\S]*?)<\/script>/.exec(source)?.[1] ?? "";
const button = /<button[\s\S]*?>/.exec(source)?.[0] ?? "";

describe("share link copy button", () => {
  it("keeps the read-only field as the fallback", () => {
    const input = /<Input[^>]*id="share-link"[^>]*>/.exec(source)?.[0] ?? "";
    expect(input).toContain("readOnly");
  });

  it("renders a hidden type=button that only the script reveals", () => {
    expect(button).toContain('type="button"');
    expect(button).toMatch(/\shidden(\s|\/|>)/);
    expect(script).toContain("button.hidden = false");
  });

  it("announces through an empty role=status region", () => {
    expect(source).toMatch(/<p[^>]*role="status"[^>]*class="sr-only"[^>]*><\/p>/);
  });

  it("takes all wording from SHARE_COPY", () => {
    for (const key of ["copyLink", "copied", "copiedStatus"]) {
      expect(source, key).toContain(`SHARE_COPY.${key}`);
    }
    expect(script).not.toMatch(/Kopiuj|Skopiowano|schowka/);
  });

  it("passes the link only to the clipboard", () => {
    expect(script).toContain("navigator.clipboard.writeText");
    for (const api of [
      "localStorage",
      "sessionStorage",
      "indexedDB",
      "document.cookie",
      "fetch(",
      "XMLHttpRequest",
      "sendBeacon",
      "console.",
      "history.",
      "location.",
      "postMessage",
    ]) {
      expect(script, api).not.toContain(api);
    }
  });
});
