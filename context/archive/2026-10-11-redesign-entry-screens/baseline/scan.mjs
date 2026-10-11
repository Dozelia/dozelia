/* eslint-disable -- one-off scan of owned files with the repo's own findHardCodedColors */
import { readFileSync, readdirSync } from "node:fs";
import { findHardCodedColors } from "../../../../src/lib/color-scan.ts";

const files = [
  "src/pages/index.astro",
  ...readdirSync("src/pages/auth").map((f) => `src/pages/auth/${f}`),
  ...readdirSync("src/components/auth").filter((f) => f.endsWith(".tsx")).map((f) => `src/components/auth/${f}`),
  "src/components/Welcome.astro",
  "src/components/Topbar.astro",
  "src/components/Banner.astro",
  "src/layouts/Layout.astro",
];
let bad = 0;
for (const f of files) {
  const found = findHardCodedColors(readFileSync(f, "utf8"));
  const inline = /style="[^"]*(#[0-9a-f]{3,8}|rgba?\(|hsla?\()/i.test(readFileSync(f, "utf8"));
  if (found.length || inline) {
    bad++;
    console.log(f, JSON.stringify(found), inline ? "inline-style colour" : "");
  }
}
console.log(`${files.length} files scanned, ${bad} with findings`);
process.exit(bad ? 1 : 0);
