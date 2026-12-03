// Local-data guard for scripts that create accounts (smoke, smoke-isolation, later Playwright): test-plan §7.
// Call it before the first request. It exits with code 2 unless the server under test and every SUPABASE_URL it
// could be using point at this machine. Zero dependencies on purpose.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const LOCAL_HOSTNAMES = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

// Plain KEY=value lines; comments, blank lines and an optional "export " prefix are skipped, quotes are stripped.
function readEnvFileValue(file, key) {
  if (!existsSync(file)) return undefined;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (match?.[1] !== key) continue;
    return match[2].trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return undefined;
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
  const sources = [
    ["process.env SUPABASE_URL", process.env.SUPABASE_URL],
    [`${path.join(cwd, ".dev.vars")} SUPABASE_URL`, readEnvFileValue(path.join(cwd, ".dev.vars"), "SUPABASE_URL")],
    [`${path.join(cwd, ".env")} SUPABASE_URL`, readEnvFileValue(path.join(cwd, ".env"), "SUPABASE_URL")],
  ].filter(([, value]) => value !== undefined && value !== "");

  if (sources.length === 0) {
    refuse("no SUPABASE_URL found in the environment, .dev.vars or .env, so the target database is unknown.");
  }
  for (const [source, value] of sources) {
    if (!isLocalUrl(value)) refuse(`${source} is ${value}, which is not local.`);
  }
}
