/* eslint-disable -- one-off capture tooling, plain Node script */
// Snapshot of user-facing string literals / text nodes in the S-24 owned source files.
// Usage: node literals.mjs <out-file>
import { readFileSync, readdirSync, writeFileSync } from "node:fs";

const out = process.argv[2];
if (!out) throw new Error("usage: node literals.mjs <out-file>");
const files = [
  "src/pages/index.astro",
  ...readdirSync("src/pages/auth").filter((f) => f.endsWith(".astro")).map((f) => `src/pages/auth/${f}`),
  ...readdirSync("src/components/auth").filter((f) => f.endsWith(".tsx")).map((f) => `src/components/auth/${f}`),
  "src/components/Welcome.astro",
  "src/components/Topbar.astro",
  "src/components/Banner.astro",
  "src/layouts/Layout.astro",
];
const hasLetters = /[A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const diacritic = /[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/;
const lines = [];
for (const file of files) {
  const src = readFileSync(file, "utf8");
  const found = new Set();
  // quoted string literals
  for (const m of src.matchAll(/(["'`])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
    const t = m[2].trim();
    if (!t || !hasLetters.test(t)) continue;
    if (!t.includes(" ") && !diacritic.test(t) && !/^[A-ZĄĆĘŁŃÓŚŹŻ]/.test(t)) continue;
    const tokens = t.split(/\s+/);
    const classLike =
      !diacritic.test(t) &&
      tokens.every((x) => /^[a-z0-9\-:/[\]().%#!_&>*=,]+$/.test(x)) &&
      tokens.some((x) => /[-:/[]/.test(x) || /^(flex|grid|block|hidden|relative|absolute|inline|underline|truncate|border|rounded|shadow|transition|italic|contents)$/.test(x));
    if (classLike) continue;
    if (/^(import|from)\b/.test(t) || /^[@./]/.test(t) || /^https?:/.test(t)) continue;
    found.add(t);
  }
  // JSX / markup text nodes (outside frontmatter/script is not separated: false positives are fine)
  for (const m of src.matchAll(/>([^<>{}]*[A-Za-ząćęłńóśźżĄĆĘŁŃÓŚŹŻ][^<>{}]*)</g)) {
    const t = m[1].replace(/\s+/g, " ").trim();
    if (t) found.add(t);
  }
  for (const t of [...found].sort()) lines.push(`${file}\t${t}`);
}
writeFileSync(out, lines.join("\n") + "\n");
console.log(`${lines.length} literals`);
