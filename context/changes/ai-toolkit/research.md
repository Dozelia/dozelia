---
date: 2026-12-06T16:20:00+0100
researcher: Claude (Opus 5.5) for lukaszgolojuch
git_commit: b63de13
branch: docs/ai-toolkit
repository: Dozelia/dozelia
topic: "Minimal @dozelia/ai-toolkit package (GitHub Packages) and the Dozelia repo as its first consumer"
tags: [research, ai-toolkit, github-packages, installer, skills]
status: complete
last_updated: 2026-12-06
last_updated_by: Claude (Opus 5.5)
---

# Research: @dozelia/ai-toolkit and its first consumer

**Git Commit**: b63de13 (master after PR #47) · **Branch**: docs/ai-toolkit

## Research Question

What does a minimal `@dozelia/ai-toolkit` package in a new repo `Dozelia/ai-toolkit` need, based on the starter pack
specs and templates, and how would the Dozelia repo install it (existing `CLAUDE.md` sentinel blocks, existing
`.claude/skills`, CI `npm ci` auth, Cloudflare build, symlink vs copy mode)?

## Summary

The pack gives a near-complete Model 1 starter: `package.json`, `install.js`, `uninstall.js`, a starter
`rules/CLAUDE.md`, a consumer `.npmrc` line and a publish workflow with validation and a skip-if-published check.
The skill itself must be written (spec: `*shared-spec-skill.md`, source conventions `*shared-conventions.md`);
for Dozelia its content can come from the reviewer's six criteria in `tools/code-reviewer/src/review-schema.ts`.

Four findings shape the plan:

1. **Copy mode via `npx` installs into the wrong directory.** `findProjectRoot()` in the installer template walks up
   from `__dirname` to the first `node_modules` parent (`install.js.template:14-23`). Under `npx`, the package lives
   in npm's `_npx/<hash>/node_modules/…` cache, so the "project root" becomes that cache directory unless
   `PROJECT_ROOT` is set. npm sets `INIT_CWD` to the directory the command was run from; the installer should prefer
   it.
2. **Skill name collision.** Claude Code already ships a built-in `/code-review` skill, and this machine also has a
   `core-skills:code-review` plugin skill. A project skill named `code-review` (the spec's name) would shadow or be
   shadowed ambiguously. Dozelia has no `.claude/skills/*review*` directory other than `10x-impl-review`,
   `10x-plan-review`, `10x-rule-review`.
3. **Dozelia commits its `.claude/` artifacts** (112 tracked files under `.claude/`, including every skill), and
   deploys with a local `npx wrangler deploy` (`context/changes/deployment/deployment-plan.md:86-105`), not a
   Cloudflare Git build. Installing the toolkit as a dependency would force GitHub Packages auth into every
   `npm ci` in `ci.yml` (two jobs, `ci.yml:18` and `ci.yml:43`); copy mode with committed output needs no CI auth
   and no Cloudflare token sync.
4. **`CLAUDE.md` sentinel blocks coexist.** Dozelia's `CLAUDE.md` already carries a
   `<!-- BEGIN @przeprogramowani/10x-cli -->` … `END` block (`CLAUDE.md:84-116`). The toolkit's markers are keyed by
   its own package name (`install.js.template:10-11`), so the two blocks do not interfere; the toolkit block is
   appended after the existing content.

## Detailed Findings

### Package and installer templates (`.claude/config-templates/*github-packages-*`)

- `package.json.template`: CommonJS, `publishConfig.registry` GitHub Packages, `files` limited to skills, rules,
  installer, uninstaller and README, `postinstall: node install.js`, bins `ai-toolkit` / `ai-toolkit-uninstall`,
  `engines.node >=22`, no dependencies.
- `install.js.template`:
  - copies each `skills/<name>/` to `<root>/.claude/skills/<name>/`, removing the target first (`:46-51`);
  - writes `rules/CLAUDE.md` into `<root>/CLAUDE.md` between `<!-- BEGIN <name> -->` / `<!-- END <name> -->`,
    replacing an existing block, refusing on a single marker (`:54-71`);
  - writes `.claude/.ai-toolkit-manifest.json` with package, version (from `package.json`), timestamp and files
    (`:84-100`);
  - catches any error and prints a warning (`:113-117`), so `npm install` never fails on it. For a bin run (copy
    mode) this also exits 0 on failure.
  - A skill dropped from a later package version is not removed from the consumer (no comparison with the previous
    manifest).
- `uninstall.js.template`: reads the manifest, removes listed files (except `CLAUDE.md`), prunes empty directories
  under `.claude`, removes the rules block, deletes the manifest. Uses `PROJECT_ROOT` or `cwd` (`:26`), which is
  correct for a bin run from the consumer root.
- `consumer.npmrc.template`: one registry-mapping line, no token.
- `rules.CLAUDE.md.template`: starter team rules with a skills table pointing at `/code-review`.

### Specs (`.claude/prompts/**`)

- `*github-packages-spec-pack.md`: required files, `package.json` shape, sentinel markers, idempotency, refuse
  on a single marker, optional consumer `preinstall` token helper for CI, never commit `_authToken`.
- `*shared-spec-skill.md`: skill `code-review`, categories naming / error handling / TypeScript / function
  design / security / testing, output Critical → Warning → Suggestion with `file:line`, final `APPROVE` /
  `REQUEST CHANGES` / `NEEDS DISCUSSION`.
- `*shared-conventions.md`: generic conventions, explicitly "a starter, not universal truth".
- `*github-packages-spec-cicd.md` + `publish-ai-toolkit.yml.template`: validate job (each `skills/*/SKILL.md`
  has frontmatter whose `name` equals its directory, `description` present, `rules/CLAUDE.md` exists,
  `node --check` on both scripts, `npm pack --dry-run`); publish job on push with `packages: write`, skip when
  `npm view name@version` succeeds, `npm publish --ignore-scripts` with `GITHUB_TOKEN`. Actions pinned to the same
  SHAs Dozelia's `review.yml` uses. The skip check treats any `npm view` failure (including auth) as "not
  published"; the following publish then fails visibly.

### Dozelia as consumer

- No `.npmrc` in the repo; `ci.yml` runs `npm ci` in the `ci` and `smoke` jobs with `actions/setup-node@v4` (not
  SHA-pinned, outside this change's scope).
- `.claude/` is tracked (112 files); skills from the 10x CLI are committed, so committed toolkit output fits the
  existing practice.
- Deploy is manual `npx wrangler deploy`; there is no Cloudflare build that would need a package token.
- The review criteria for a Dozelia-specific skill exist in `tools/code-reviewer/src/review-schema.ts:5-40`
  (`SYSTEM_PROMPT`) and the rubrics at `:42-91`; the skill would restate them for interactive use, a second copy of
  the same rules (the CI agent stays the enforced one).

### GitHub Packages access (registry docs)

- Publish: `GITHUB_TOKEN` with `packages: write`, no secret.
- Read from Actions in the same organization: `GITHUB_TOKEN` after granting the consumer repo access in the
  package's settings (Manage Actions access); otherwise 403/404.
- Read locally: classic PAT with `read:packages` via `npm login --scope=@dozelia --registry=https://npm.pkg.github.com`
  (fine-grained tokens not supported as of the pack's October 2026 note).

## Code References

- `.claude/config-templates/*github-packages-install.js.template:14-23` — project-root resolution (npx issue)
- `.claude/config-templates/*github-packages-install.js.template:54-71` — sentinel block logic
- `.claude/config-templates/*github-packages-install.js.template:113-117` — errors downgraded to warnings
- `.claude/config-templates/*github-packages-uninstall.js.template:26-46` — manifest-driven removal
- `.claude/config-templates/*github-packages-publish-ai-toolkit.yml.template:73-90` — skip-if-published
- `CLAUDE.md:84-116` — existing 10x-cli sentinel block
- `.github/workflows/ci.yml:18,43` — consumer `npm ci` steps
- `tools/code-reviewer/src/review-schema.ts:5-91` — Dozelia review criteria and rubrics

## Historical Context

- `context/archive/2026-12-06-ci-cd-code-review/requirements.md` — the six Dozelia review criteria and the verdict
  rule this skill can mirror.
- `context/foundation/lessons.md` — "Make CI steps install or pin every tool they call" (pinned actions; no
  preinstalled tools).

## Open Questions

- Skill name: keep the spec's `code-review` (collides with the built-in `/code-review`) or a scoped name such as
  `dozelia-review`.
- Consumer install mode: copy mode with committed output (no CI auth) or dependency with postinstall (auth in both
  `npm ci` jobs and a local PAT for every developer).
- Installer exit code in copy mode: keep the template's warning-only behaviour or fail the bin run (exit 1) while
  keeping postinstall non-fatal.
- Repo visibility: private `Dozelia/ai-toolkit` (package private, read needs a token) or public.
