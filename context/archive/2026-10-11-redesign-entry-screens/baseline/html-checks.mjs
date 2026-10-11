/* eslint-disable -- one-off checks over saved HTML: notices visible + inside the form, interactive minimum-size classes */
import { readFileSync, readdirSync } from "node:fs";
const dir = process.argv[2];
const errors = {
  "5-signin-invalid-credentials": "Nieprawidłowy adres e-mail lub hasło.",
  "6-signin-raw-query": "Coś poszło nie tak. Spróbuj ponownie.",
  "7-signin-service-unavailable": "Usługa jest chwilowo niedostępna. Spróbuj ponownie później.",
  "8-signin-email-not-confirmed": "Potwierdź adres e-mail, zanim się zalogujesz.",
  "9-signin-rate-limited": "Zbyt wiele prób. Odczekaj chwilę i spróbuj ponownie.",
  "11-signup-email-taken": "Konto z tym adresem e-mail już istnieje.",
  "12-signup-weak-password": "Hasło musi mieć co najmniej 6 znaków.",
  "13-signup-disabled": "Rejestracja jest obecnie wyłączona.",
};
const TAGRE = /<(\/?)([a-zA-Z0-9-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const VOID = new Set(["input", "br", "img", "meta", "link", "hr", "path", "rect", "circle", "polyline", "polygon", "line"]);
const BIG = /(^|\s)(min-h-11|min-h-12|size-11|size-12|h-11|h-12|min-h-\[(4[4-9]|[5-9]\d)px\])(\s|$)/;
let bad = 0;
const fail = (m) => { bad++; console.log("FAIL", m); };

for (const f of readdirSync(dir).filter((x) => x.endsWith(".html")).sort()) {
  const name = f.replace(".html", "");
  const html = readFileSync(`${dir}/${f}`, "utf8").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<style[\s\S]*?<\/style>/gi, "");
  // walk the tag tree, tracking hidden ancestors and form membership
  const stack = [];
  const items = []; // {tag, attrs, hidden, inForm, text}
  let last = 0;
  let m;
  TAGRE.lastIndex = 0;
  while ((m = TAGRE.exec(html))) {
    const text = html.slice(last, m.index).replace(/\s+/g, " ").trim();
    last = TAGRE.lastIndex;
    if (text) items.push({ type: "text", text, hidden: stack.some((s) => s.hidden), inForm: stack.some((s) => s.tag === "form") });
    const [, close, tag, attrs] = m;
    if (close) {
      const i = stack.map((s) => s.tag).lastIndexOf(tag);
      if (i >= 0) stack.length = i;
      continue;
    }
    const cls = attrs.match(/class="([^"]*)"/)?.[1] ?? "";
    const hidden = /(^|\s)(hidden|sr-only)(\s|$)/.test(cls) || /\shidden(\s|=|$)/.test(attrs) || /aria-hidden="true"/.test(attrs);
    items.push({ type: "tag", tag, attrs, cls, hidden: hidden || stack.some((s) => s.hidden), inForm: stack.some((s) => s.tag === "form") || tag === "form" });
    if (!VOID.has(tag) && !attrs.endsWith("/")) stack.push({ tag, hidden });
  }
  // interactive controls need a minimum-size class (inline links inside a Banner sentence excepted)
  let inBanner = 0;
  for (const it of items) {
    if (it.type !== "tag") continue;
    if (!["a", "button", "input"].includes(it.tag)) continue;
    if (it.tag === "input" && /type="hidden"/.test(it.attrs)) continue;
    if (/role="(status|alert)"/.test(it.attrs)) continue;
    if (!BIG.test(it.cls)) {
      // allowed: link inside a notice
      const idx = items.indexOf(it);
      const inNotice = items.slice(0, idx).reverse().find((x) => x.type === "tag" && /role="(status|alert)"/.test(x.attrs));
      if (it.tag === "a" && inNotice && /\[&_a\]|banner/.test(inNotice.cls ?? "")) continue;
      fail(`${name}: <${it.tag}> without minimum-size class: ${it.cls.slice(0, 80)}`);
    }
  }
  const must = errors[name];
  if (must) {
    const hit = items.find((x) => x.type === "text" && x.text.includes(must));
    if (!hit) fail(`${name}: message not found`);
    else if (hit.hidden) fail(`${name}: message hidden`);
    else if (!hit.inForm) fail(`${name}: message outside the form`);
  }
  if (name.startsWith("2-home-deleted")) {
    const hit = items.find((x) => x.type === "text" && x.text.includes("Twoje konto zostało usunięte."));
    if (!hit || hit.hidden) fail(`${name}: deleted notice missing or hidden`);
  }
}
console.log(bad ? `${bad} failures` : "html checks passed");
process.exit(bad ? 1 : 0);
