// Re-derives the .txt files of a capture directory from its saved .html with the (fixed) strip() of capture.mjs.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2];
const decode = (s) =>
  s
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");

const BLOCK =
  /<\/?(p|div|li|ul|ol|h[1-6]|section|article|header|footer|main|nav|aside|form|table|thead|tbody|tr|td|th|details|summary|label|button|a|br|dl|dt|dd|fieldset|legend|figure|figcaption)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi;

// One line per block element; e-mail and share token masked; dates kept.
function strip(html, email) {
  const text = decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
      .replace(BLOCK, "\n")
      .replace(/<(?:"[^"]*"|'[^']*'|[^>"'])*>/g, " "),
  )
    .replaceAll(email, "<EMAIL>")
    .replace(/\/shared\/[A-Za-z0-9_-]{16,}/g, "/shared/<TOKEN>");
  return (
    text
      .split("\n")
      .map((line) => line.replace(/\s+/g, " ").trim())
      .filter(Boolean)
      .join("\n") + "\n"
  );
}

function section(html, tag) {
  const m = html.match(new RegExp(`<${tag}\\b[\\s\\S]*?</${tag}>`, "i"));
  return m ? m[0] : "";
}

for (const f of readdirSync(dir).filter((n) => n.endsWith(".html"))) {
  const html = readFileSync(join(dir, f), "utf8");
  const name = f.replace(/\.html$/, "");
  writeFileSync(join(dir, `${name}.main.txt`), strip(section(html, "main"), "<EMAIL>"));
  writeFileSync(join(dir, `${name}.page.txt`), strip(section(html, "body"), "<EMAIL>"));
}
