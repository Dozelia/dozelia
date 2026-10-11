/* eslint-disable -- one-off capture tooling, plain Node script */
// Lists synthetic capture accounts still in the LOCAL Supabase (reads .dev.vars; refuses non-local URLs).
import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".dev.vars", "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(env.SUPABASE_URL)) throw new Error("not local");
const r = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/users?per_page=1000`, {
  headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` },
});
const { users } = await r.json();
const left = users.filter((u) => /^capture-.*@example\.com$/.test(u.email));
console.log(`capture accounts remaining: ${left.length}`);
process.exit(left.length ? 1 : 0);
