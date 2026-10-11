/* eslint-disable -- one-off: proves the fixed tag regex reproduces the saved "before" text from the saved before HTML */
import { readFileSync, readdirSync } from "node:fs";
const dir = process.argv[2];
const TAG = /<(?:"[^"]*"|'[^']*'|[^'">])*>/g;
const decode = (s) => s.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
let bad = 0;
for (const f of readdirSync(dir).filter((x) => x.endsWith(".html"))) {
  const html = readFileSync(`${dir}/${f}`, "utf8").replaceAll("<EMAIL>", "@@EMAIL@@");
  const text = decode(html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(TAG, " ")).replace(/\s+/g, " ").trim();
  const saved = readFileSync(`${dir}/${f.replace(".html", ".txt")}`, "utf8").split("\n--- attributes ---")[0];
  const same = saved === text.replaceAll("@@EMAIL@@", "<EMAIL>");
  if (!same) { bad++; console.log("DIFF", f); }
}
console.log(bad ? `${bad} differ` : "before text reproduced by fixed regex");
