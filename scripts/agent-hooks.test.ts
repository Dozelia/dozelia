// Proof for the Claude Code agent hooks in .claude/hooks/ (wired in .claude/settings.json).
// Each case pipes a hook payload into the real script inside a throwaway git repo and asserts the
// exit code and the channel: Claude Code only shows stderr to the agent on exit 2.
// Linter, test runner and typechecker are stubbed with node_modules/.bin scripts that flag a marker,
// so the cases stay fast; git, jq, npx and the hook scripts are real.
// Run: npm run test:hooks
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const SOURCE_ROOT = join(import.meta.dirname, "..");

interface Run {
  code: number | null;
  stdout: string;
  stderr: string;
}

let base: string; // temp dir holding every repo below
let repo: string; // the session's checkout
let worktree: string; // sibling worktree of the same repository
let otherRepo: string; // an unrelated repository with errors in it
let bareRepo: string; // same repository shape, but no linter/test runner/typechecker installed
let stubLog: string;

function sh(cwd: string, cmd: string) {
  const r = spawnSync("bash", ["-c", cmd], { cwd, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`${cmd} failed in ${cwd}: ${r.stderr}`);
}

const STUBS: Record<string, string> = {
  // Flags every file argument containing LINT_ERROR, like ESLint: exit 1 + stdout.
  eslint: `#!/bin/sh
echo "eslint $*" >>"$STUB_LOG"
st=0
for a in "$@"; do case "$a" in -*) ;; *) if grep -q LINT_ERROR "$a" 2>/dev/null; then echo "$a  1:7  error  'x' is assigned a value but never used  no-unused-vars"; st=1; fi ;; esac; done
exit $st`,
  // Fails when any source file carries TEST_FAILS, like a red assertion: exit 1 + stdout.
  vitest: `#!/bin/sh
echo "vitest $*" >>"$STUB_LOG"
if grep -rlq TEST_FAILS src 2>/dev/null; then echo "FAIL src/sum.test.ts > adds  AssertionError: expected 3 to be 4"; exit 1; fi
exit 0`,
  // Fails when any source file carries TYPE_ERROR.
  astro: `#!/bin/sh
echo "astro $*" >>"$STUB_LOG"
if f=$(grep -rl TYPE_ERROR src 2>/dev/null); then echo "$f:1:7 - error ts(2322): Type 'string' is not assignable to type 'number'."; exit 1; fi
exit 0`,
};

function makeRepo(dir: string, { stubs }: { stubs: boolean }) {
  mkdirSync(join(dir, "src"), { recursive: true });
  writeFileSync(
    join(dir, "package.json"),
    JSON.stringify({ name: "hook-proof", private: true, scripts: { "test:hooks": 'echo "test:hooks" >>"$STUB_LOG"' } }),
  );
  writeFileSync(join(dir, ".gitignore"), "node_modules/\n");
  writeFileSync(join(dir, "src/clean.ts"), "export const ok = 1;\n");
  writeFileSync(join(dir, "README.md"), "# proof\n");
  cpSync(join(SOURCE_ROOT, ".claude/hooks"), join(dir, ".claude/hooks"), { recursive: true });
  cpSync(join(SOURCE_ROOT, ".claude/settings.json"), join(dir, ".claude/settings.json"));
  if (stubs) {
    mkdirSync(join(dir, "node_modules/.bin"), { recursive: true });
    for (const [name, body] of Object.entries(STUBS)) {
      const p = join(dir, "node_modules/.bin", name);
      writeFileSync(p, body);
      chmodSync(p, 0o755);
    }
  }
  sh(dir, "git init -q -b main && git add -A && git -c user.email=t@t -c user.name=t commit -qm init");
}

function hook(name: string, payload: unknown, opts: { cwd?: string; env?: Record<string, string> } = {}): Run {
  const input = typeof payload === "string" ? payload : JSON.stringify(payload);
  const cwd = opts.cwd ?? repo;
  const r = spawnSync("bash", [join(cwd, ".claude/hooks", name)], {
    cwd,
    input,
    encoding: "utf8",
    env: { ...process.env, STUB_LOG: stubLog, TMPDIR: join(base, "tmp"), ...opts.env },
    timeout: 60_000,
  });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

const edit = (file: string, cwd = repo, extra: Record<string, unknown> = {}) => ({
  session_id: "s1",
  cwd,
  hook_event_name: "PostToolUse",
  tool_name: "Edit",
  tool_input: { file_path: file },
  ...extra,
});
const stop = (cwd = repo, extra: Record<string, unknown> = {}) => ({
  session_id: "s1",
  cwd,
  hook_event_name: "Stop",
  stop_hook_active: false,
  ...extra,
});

function write(dir: string, rel: string, body: string) {
  writeFileSync(join(dir, rel), body);
}
function resetTree(dir: string) {
  sh(dir, "git checkout -q -- . && git clean -qfd -e node_modules");
  rmSync(join(base, "tmp/claude-hooks"), { recursive: true, force: true });
  writeFileSync(stubLog, "");
}

beforeAll(() => {
  base = mkdtempSync(join(tmpdir(), "agent-hooks-"));
  mkdirSync(join(base, "tmp"));
  stubLog = join(base, "stub.log");
  writeFileSync(stubLog, "");
  repo = join(base, "repo");
  otherRepo = join(base, "other");
  bareRepo = join(base, "bare");
  makeRepo(repo, { stubs: true });
  makeRepo(otherRepo, { stubs: true });
  makeRepo(bareRepo, { stubs: false });
  worktree = join(base, "repo-wt");
  sh(repo, `git worktree add -q -b wt "${worktree}"`);
  cpSync(join(repo, "node_modules"), join(worktree, "node_modules"), { recursive: true });
  write(otherRepo, "src/broken.ts", "const x = 1; // LINT_ERROR TYPE_ERROR TEST_FAILS\n");
});

afterAll(() => {
  rmSync(base, { recursive: true, force: true });
});

describe("per edit: lint-edited-file.sh", () => {
  it("blocks a broken file with exit 2 and names file and rule on stderr", () => {
    resetTree(repo);
    write(repo, "src/broken.ts", "const x = 1; // LINT_ERROR\n");
    const r = hook("lint-edited-file.sh", edit(join(repo, "src/broken.ts")));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("ESLint reported errors in");
    expect(r.stderr).toContain("src/broken.ts");
    expect(r.stderr).toContain("no-unused-vars");
  });

  it("covers .astro files", () => {
    resetTree(repo);
    write(repo, "src/Page.astro", "---\nconst x = 1; // LINT_ERROR\n---\n");
    expect(hook("lint-edited-file.sh", edit(join(repo, "src/Page.astro"))).code).toBe(2);
  });

  it("passes a clean file silently", () => {
    resetTree(repo);
    const r = hook("lint-edited-file.sh", edit(join(repo, "src/clean.ts")));
    expect(r.code).toBe(0);
    expect(r.stderr).toBe("");
  });

  it("skips uncovered types, missing files and path-less or unparseable payloads", () => {
    resetTree(repo);
    expect(hook("lint-edited-file.sh", edit(join(repo, "README.md"))).code).toBe(0);
    expect(hook("lint-edited-file.sh", edit(join(repo, "src/nope.ts"))).code).toBe(0);
    expect(hook("lint-edited-file.sh", {}).code).toBe(0);
    expect(hook("lint-edited-file.sh", "not json").code).toBe(0);
    expect(hook("lint-edited-file.sh", { tool_name: "Bash", tool_input: { command: "ls" } }).code).toBe(0);
    expect(readFileSync(stubLog, "utf8")).toBe("");
  });

  it("resolves a relative path against the payload cwd", () => {
    resetTree(repo);
    write(repo, "src/broken.ts", "const x = 1; // LINT_ERROR\n");
    expect(hook("lint-edited-file.sh", edit("src/broken.ts")).code).toBe(2);
  });

  it("checks the session's checkout even when CLAUDE_PROJECT_DIR points at another one", () => {
    resetTree(repo);
    const r = hook("lint-edited-file.sh", edit(join(repo, "src/clean.ts")), {
      env: { CLAUDE_PROJECT_DIR: otherRepo },
    });
    expect(r.code).toBe(0);
  });

  it("skips a broken file that belongs to another repository", () => {
    resetTree(repo);
    expect(hook("lint-edited-file.sh", edit(join(otherRepo, "src/broken.ts"))).code).toBe(0);
  });

  it("fails visibly when ESLint is not installed", () => {
    write(bareRepo, "src/broken.ts", "const x = 1; // LINT_ERROR\n");
    const r = hook("lint-edited-file.sh", edit(join(bareRepo, "src/broken.ts"), bareRepo), { cwd: bareRepo });
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("ESLint reported errors in");
  });
});

describe("per edit: related-tests.sh", () => {
  it("blocks with exit 2 when a related test fails (behavioural failure)", () => {
    resetTree(repo);
    write(repo, "src/sum.ts", "export const sum = (a: number, b: number) => a - b; // TEST_FAILS\n");
    const r = hook("related-tests.sh", edit(join(repo, "src/sum.ts")));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Tests related to");
    expect(r.stderr).toContain("AssertionError");
  });

  it("passes a clean file and skips uncovered, missing and path-less payloads", () => {
    resetTree(repo);
    expect(hook("related-tests.sh", edit(join(repo, "src/clean.ts"))).code).toBe(0);
    expect(hook("related-tests.sh", edit(join(repo, "README.md"))).code).toBe(0);
    expect(hook("related-tests.sh", edit(join(repo, "src/nope.ts"))).code).toBe(0);
    expect(hook("related-tests.sh", {}).code).toBe(0);
    expect(hook("related-tests.sh", "not json").code).toBe(0);
  });

  it("fails visibly when Vitest is not installed", () => {
    const r = hook("related-tests.sh", edit(join(bareRepo, "src/clean.ts"), bareRepo), { cwd: bareRepo });
    expect(r.code).toBe(2);
  });
});

describe("end of turn: end-of-turn.sh", () => {
  it("passes a clean tree with no changes without running any check", () => {
    resetTree(repo);
    const r = hook("end-of-turn.sh", stop());
    expect(r.code).toBe(0);
    expect(readFileSync(stubLog, "utf8")).toBe("");
  });

  it("skips a docs-only turn without running any check", () => {
    resetTree(repo);
    write(repo, "README.md", "# changed\n");
    expect(hook("end-of-turn.sh", stop()).code).toBe(0);
    expect(readFileSync(stubLog, "utf8")).toBe("");
  });

  it("passes a clean code change after running lint, tests and typecheck", () => {
    resetTree(repo);
    write(repo, "src/clean.ts", "export const ok = 2;\n");
    const r = hook("end-of-turn.sh", stop());
    expect(r.code).toBe(0);
    const log = readFileSync(stubLog, "utf8");
    expect(log).toContain("eslint --quiet src/clean.ts");
    expect(log).toContain("vitest run");
    expect(log).toContain("astro check --minimumSeverity error");
  });

  it("blocks a lint error written through the shell (no per-edit payload) and names the file", () => {
    resetTree(repo);
    write(repo, "src/bypass.ts", "const x = 1; // LINT_ERROR\n");
    const r = hook("end-of-turn.sh", stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Fix these before you finish");
    expect(r.stderr).toContain("src/bypass.ts");
  });

  it("blocks a failing unit test and a type error in one message", () => {
    resetTree(repo);
    write(repo, "src/sum.ts", "export const sum = (a: number, b: number) => a - b; // TEST_FAILS TYPE_ERROR\n");
    const r = hook("end-of-turn.sh", stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Unit tests fail");
    expect(r.stderr).toContain("Typecheck (astro check) fails");
  });

  it("runs tests and typecheck when a code file was only deleted", () => {
    resetTree(repo);
    rmSync(join(repo, "src/clean.ts"));
    const r = hook("end-of-turn.sh", stop());
    expect(r.code).toBe(0);
    const log = readFileSync(stubLog, "utf8");
    expect(log).not.toContain("eslint");
    expect(log).toContain("vitest run");
    expect(log).toContain("astro check");
  });

  it("re-runs the hook proof when a hook script changed, and not otherwise", () => {
    resetTree(repo);
    write(
      repo,
      ".claude/hooks/related-tests.sh",
      readFileSync(join(repo, ".claude/hooks/related-tests.sh"), "utf8") + "\n",
    );
    expect(hook("end-of-turn.sh", stop()).code).toBe(0);
    expect(readFileSync(stubLog, "utf8")).toContain("test:hooks");
    resetTree(repo);
    write(repo, "src/clean.ts", "export const ok = 2;\n");
    hook("end-of-turn.sh", stop());
    expect(readFileSync(stubLog, "utf8")).not.toContain("test:hooks");
  });

  it("lets the agent finish on the retry even while the error is still there", () => {
    resetTree(repo);
    write(repo, "src/bypass.ts", "const x = 1; // LINT_ERROR\n");
    expect(hook("end-of-turn.sh", stop(repo, { stop_hook_active: true })).code).toBe(0);
    expect(hook("end-of-turn.sh", stop(repo, { loop_count: 1 })).code).toBe(0);
  });

  it("tolerates an empty or unparseable payload", () => {
    resetTree(repo);
    expect(hook("end-of-turn.sh", {}).code).toBe(0);
    expect(hook("end-of-turn.sh", "not json").code).toBe(0);
  });

  it("sweeps a sibling worktree registered by a per-edit hook in the same session", () => {
    resetTree(repo);
    resetTree(worktree);
    write(worktree, "src/broken.ts", "const x = 1; // LINT_ERROR\n");
    hook("lint-edited-file.sh", edit(join(worktree, "src/broken.ts"), repo));
    const r = hook("end-of-turn.sh", stop(repo));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain(worktree);
    resetTree(worktree);
  });

  it("checks the session's checkout even when CLAUDE_PROJECT_DIR points at another one", () => {
    resetTree(repo);
    expect(hook("end-of-turn.sh", stop(), { env: { CLAUDE_PROJECT_DIR: otherRepo } }).code).toBe(0);
  });

  it("fails visibly when the linter, test runner and typechecker are not installed", () => {
    write(bareRepo, "src/clean.ts", "export const ok = 3;\n");
    const r = hook("end-of-turn.sh", stop(bareRepo), { cwd: bareRepo });
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Typecheck (astro check) fails");
  });
});

describe(".claude/settings.json commands", () => {
  it("every hook command reaches an executable script from a worktree with a stale CLAUDE_PROJECT_DIR", () => {
    resetTree(repo);
    const settings = JSON.parse(readFileSync(join(worktree, ".claude/settings.json"), "utf8")) as {
      hooks: Record<string, { hooks: { command: string }[] }[]>;
    };
    const commands = Object.values(settings.hooks).flatMap((groups) =>
      groups.flatMap((g) => g.hooks.map((h) => h.command)),
    );
    expect(commands.length).toBe(3);
    for (const command of commands) {
      const r = spawnSync("sh", ["-c", command], {
        cwd: worktree,
        input: JSON.stringify({ cwd: worktree, stop_hook_active: true }),
        encoding: "utf8",
        env: {
          ...process.env,
          CLAUDE_PROJECT_DIR: join(base, "does-not-exist"),
          STUB_LOG: stubLog,
          TMPDIR: join(base, "tmp"),
        },
      });
      expect(r.status, `${command}: ${r.stderr}`).toBe(0);
    }
    expect(existsSync(join(worktree, ".claude/hooks/end-of-turn.sh"))).toBe(true);
  });
});
