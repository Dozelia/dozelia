// Local-data guard for scripts that create accounts (smoke, smoke-isolation, Playwright via
// tests/e2e/global-setup.ts): test-plan §7. Call it before the first request. It exits with code 2 unless the server
// under test and every SUPABASE_URL it could be using point at this machine. Zero dependencies on purpose.
//
// Sources: process.env, the env files in cwd, and dist/server/.dev.vars, the copy `npm run build` makes and
// `npm run preview` serves (so a stale build against a hosted project is refused too).
//
// Limit: it checks the environment of the directory the SCRIPT runs in. It cannot see which database a server started
// elsewhere uses, so build and start the preview from the same directory.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

// Env files wrangler and Vite may load: .dev.vars, .dev.vars.<env>, .env, .env.local, .env.<mode>[.local].
// Templates (*.example) are never loaded, so they are skipped.
const ENV_FILE = /^\.(dev\.vars|env)(\..+)?$/;

// The secrets file of the built worker, relative to cwd; read only when it exists.
const BUILT_DEV_VARS = path.join("dist", "server", ".dev.vars");

function envFilesIn(dir) {
  return readdirSync(dir)
    .filter((name) => ENV_FILE.test(name) && !name.endsWith(".example"))
    .sort();
}

// Every KEY=value line for the key, in file order. Comments, blank lines and an optional "export " prefix are
// skipped; quotes are stripped; an unquoted value loses a trailing " # comment" (as dotenv does).
function readEnvFileValues(file, key) {
  if (!existsSync(file)) return [];
  const values = [];
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match?.[1] !== key) continue;
    const raw = match[2].trim();
    const quoted = raw.match(/^(["'])(.*)\1$/);
    values.push(quoted ? quoted[2] : raw.replace(/\s+#.*$/, ""));
  }
  return values;
}

function isLocalUrl(value) {
  try {
    return LOCAL_HOSTNAMES.has(new URL(value).hostname);
  } catch {
    // Not a URL at all: it cannot be proven local, so it counts as not local.
    return false;
  }
}

function refuse(message) {
  console.error(`Refusing to run: ${message}`);
  console.error("This script creates and deletes accounts and must only touch local Supabase (test-plan §7).");
  console.error(
    "Point SUPABASE_URL at the API_URL from `npx supabase status -o env` (in a worktree .dev.vars), then retry.",
  );
  process.exit(2);
}

export function assertLocalSupabase({ baseUrl }) {
  if (!isLocalUrl(baseUrl)) refuse(`BASE_URL ${baseUrl} is not a local address.`);

  const cwd = process.cwd();
  const sources = [];
  if (process.env.SUPABASE_URL) sources.push(["process.env SUPABASE_URL", process.env.SUPABASE_URL]);
  const files = [...envFilesIn(cwd).map((name) => path.join(cwd, name)), path.join(cwd, BUILT_DEV_VARS)];
  for (const file of files) {
    const values = readEnvFileValues(file, "SUPABASE_URL").filter((value) => value !== "");
    // dotenv keeps the last of duplicate keys; refuse instead of guessing which one the server reads.
    if (values.length > 1) refuse(`${file} sets SUPABASE_URL ${values.length} times; keep exactly one.`);
    if (values.length === 1) sources.push([`${file} SUPABASE_URL`, values[0]]);
  }

  if (sources.length === 0) {
    refuse(
      `no SUPABASE_URL found in the environment, the env files in this directory or ${BUILT_DEV_VARS}, so the target is unknown.`,
    );
  }
  for (const [source, value] of sources) {
    if (!isLocalUrl(value)) refuse(`${source} is ${value}, which is not local.`);
  }
}
