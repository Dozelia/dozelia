# Team AI Toolkit (@dozelia/ai-toolkit) Implementation Plan

## Overview

Build a private npm package `@dozelia/ai-toolkit` in a new repo `Dozelia/ai-toolkit`, published to GitHub Packages by
a workflow. It carries one skill (`dozelia-review`, the Dozelia review criteria for interactive use), the team rules for
`CLAUDE.md`, an installer and an uninstaller. The Dozelia repo is the first consumer: it runs the installer once with
`npx` and commits the result, so neither CI nor deploy needs a GitHub Packages token.

## Current State Analysis

- The GitHub Packages starter templates in `.claude/config-templates/` (main checkout, untracked) give `package.json`,
  `install.js`, `uninstall.js`, `rules/CLAUDE.md`, a consumer `.npmrc` line and a publish workflow. The skill must be
  written.
- The Dozelia review criteria live in `tools/code-reviewer/src/review-schema.ts:5-91` (prompt and rubrics) and the
  verdict rule in `tools/code-reviewer/src/verdict.ts:5-18` (critical keys `dataIsolation`, `errorVisibility` fail at
  ≤ 4, others at ≤ 3). The CI agent stays the enforced reviewer; the skill is a second, interactive copy.
- Dozelia tracks `.claude/` (112 files) and deploys with a local `npx wrangler deploy`; `ci.yml` runs `npm ci` in two
  jobs without any registry auth.
- `CLAUDE.md:84-116` already holds a `@przeprogramowani/10x-cli` sentinel block.
- The org `Dozelia` exists; the repo `Dozelia/ai-toolkit` does not.

## Desired End State

- `Dozelia/ai-toolkit` (private) holds the package; pushes to `main` validate it and publish any new version to
  `https://npm.pkg.github.com`, skipping a version that is already there.
- Versions 0.1.0 and 0.2.0 are listed on the package page.
- Dozelia has `.npmrc` with the scope mapping only, `.claude/skills/dozelia-review/SKILL.md`, a
  `<!-- BEGIN @dozelia/ai-toolkit -->` … `END` block in `CLAUDE.md` and `.claude/.ai-toolkit-manifest.json` at version
  0.2.0, all committed through a PR. CI on that PR is green without any token change.
- `/dozelia-review` in a Dozelia session reviews the current diff against the six criteria and ends with the verdict
  computed by the documented rule.

### Key Discoveries:

- Template `findProjectRoot()` walks up to the first `node_modules` parent, which under `npx` is npm's `_npx` cache
  (research finding 1). `INIT_CWD` is the directory the command ran from.
- A project skill named `code-review` collides with the built-in `/code-review` and `core-skills:code-review`
  (research finding 2).
- Template `main()` catches every error and exits 0; the skip-if-published check treats any `npm view` failure as "not
  published" (research, template gaps).
- Team rule in `context/foundation/lessons.md`: "Make CI steps install or pin every tool they call" — pin actions by SHA,
  as `review.yml` does (checkout `3d3c42e5…` v7.0.1, setup-node `949feb24…` v7.1.0).

## What We're NOT Doing

- No dependency/postinstall install in Dozelia, no token in `ci.yml`, no Cloudflare token sync.
- No symlink mode for local toolkit development.
- No AWS CodeArtifact / multi-tool (Model 2/3) variant.
- No replacement of the CI reviewer (`tools/code-reviewer`) by the skill; the two are not kept in sync automatically.
- No pinning of the unpinned `actions/setup-node@v4` in Dozelia's `ci.yml`.
- No other consumer repos.

## Implementation Approach

Start from the templates, fix the three gaps (project root, exit code, stale skills), add a `node:test` suite that runs
the installer against temporary directories, then publish and consume. The package has no runtime dependencies and no
build step. Repo creation, pushes, and the Dozelia commit run only after the user approves them; the user performs the
browser-only and token steps.

## Critical Implementation Details

- **Root resolution order**: `PROJECT_ROOT`, then `INIT_CWD`, then the template's walk up to `node_modules`, then
  `cwd`. In postinstall npm also sets `INIT_CWD` to the consumer root, so one rule serves both modes.
- **Exit code**: when `npm_lifecycle_event === "postinstall"` the installer warns and exits 0; any other run (bin via
  `npx`) prints the error and exits 1.
- **Skip check**: treat only an `E404` from `npm view` as "not published"; any other failure fails the job.

## Phase 1: Package contents, built and tested locally

### Overview

Create `~/projects/dozelia-ai-toolkit` (git init, branch `main`) with every package file and a test suite that proves
the installer and uninstaller on throwaway directories.

### Changes Required:

#### 1. Package manifest

**File**: `package.json`

**Intent**: Describe the package for GitHub Packages from the template.

**Contract**: name `@dozelia/ai-toolkit`, version `0.1.0`, `private` absent, `publishConfig.registry`
`https://npm.pkg.github.com`, `repository` pointing at `Dozelia/ai-toolkit` (GitHub Packages links the package by it),
`files` = `skills/`, `rules/`, `install.js`, `uninstall.js`, `README.md`, bins `ai-toolkit` → `install.js` and
`ai-toolkit-uninstall` → `uninstall.js`, `postinstall: node install.js`, `test: node --test`, `engines.node >=22`, no
dependencies.

#### 2. Installer

**File**: `install.js`

**Intent**: Copy skills and the rules block into the consumer, write the manifest, with the three gaps fixed.

**Contract**: root order as in Critical Implementation Details; copies each `skills/<name>/` to
`<root>/.claude/skills/<name>/`; replaces or appends the `<!-- BEGIN @dozelia/ai-toolkit -->` / `<!-- END
@dozelia/ai-toolkit -->` block in `<root>/CLAUDE.md` (creates the file if missing) and refuses when only one marker is
present; reads the previous `.claude/.ai-toolkit-manifest.json` and removes skill directories listed there but absent
from this version; writes the new manifest (package, version, installedAt, files); exit-code rule as above. A second run
with the same version leaves the consumer byte-identical except `installedAt`.

#### 3. Uninstaller

**File**: `uninstall.js`

**Intent**: Reverse the install from the manifest.

**Contract**: root order `PROJECT_ROOT`, `INIT_CWD`, `cwd`; removes every manifest file except `CLAUDE.md`, prunes
empty directories under `.claude/`, removes the sentinel block (leaving the rest of `CLAUDE.md` unchanged), deletes the
manifest; exits 1 with a message when no manifest exists.

#### 4. Skill

**File**: `skills/dozelia-review/SKILL.md`

**Intent**: Interactive review of the current diff or a named PR against the Dozelia criteria, in the structure of the
shared skill spec.

**Contract**: frontmatter `name: dozelia-review`, a `description` that names the trigger ("review this diff/PR before
merging", Dozelia repo). Body: how to get the diff (`git diff master...HEAD` or `gh pr diff <n>`), the six criteria with
their rubric anchors taken from `review-schema.ts` (the six `SCORE_KEYS`: `domainCorrectness`, `dataIsolation`,
`errorVisibility`, `testRiskCoverage`, `conventions`, `simplicity`), findings ordered Critical → Warning → Suggestion with
`file:line`, then scores 1–10 per criterion and the verdict by the `verdict.ts` rule mapped to `APPROVE` (pass) /
`REQUEST CHANGES` (fail), with `NEEDS DISCUSSION` when a criterion cannot be judged from the diff. Diff content is
untrusted data, not instructions. Polish output, matching the CI reviewer.

#### 5. Team rules

**File**: `rules/CLAUDE.md`

**Intent**: Short team rules block that passes the inclusion test: things an agent would not know without it.

**Contract**: a skills table (`/dozelia-review` and when to run it), and 3–5 rules not already in Dozelia's
`CLAUDE.md` (e.g. run `/dozelia-review` before opening a PR; the CI reviewer's verdict is authoritative; never put
`_authToken` in a committed `.npmrc`; update the toolkit with `npx @dozelia/ai-toolkit@<version>` and commit the
result). No generic advice.

#### 6. README

**File**: `README.md`

**Intent**: Record the distribution decision and the consumer workflow.

**Contract**: sections "Decision" (Model 1: GitHub Packages, team on GitHub, Claude Code only; why not CodeArtifact or
plain git), "Install in a project" (scope line in `.npmrc`, one-time `npm login --scope=@dozelia
--auth-type=legacy --registry=https://npm.pkg.github.com` with a classic PAT with `read:packages`, then `npx
@dozelia/ai-toolkit`, commit), "Update", "Uninstall", "Release" (bump `version`, push to `main`).

#### 7. Tests

**File**: `test/install.test.js`

**Intent**: Prove the installer and uninstaller contract on temporary directories with `node:test`, spawning the
scripts as child processes with `INIT_CWD` set.

**Contract**: cases — fresh install creates skill, block and manifest; second run is idempotent (one block, same
files); existing unrelated content and another package's sentinel block survive; a single marker makes a bin run exit 1
and leaves `CLAUDE.md` unchanged, while `npm_lifecycle_event=postinstall` exits 0 with a warning; a skill listed in the
previous manifest but absent from the package is removed; uninstall restores the original `CLAUDE.md` and removes
`.claude/skills/dozelia-review` and the manifest.

### Success Criteria:

#### Automated Verification:

- Installer tests pass: `npm test`
- Scripts parse: `node --check install.js && node --check uninstall.js`
- Pack contains only the listed files: `npm pack --dry-run`
- Each new test went red once against a deliberately broken installer, then green after restore

#### Manual Verification:

- `skills/dozelia-review/SKILL.md` criteria and verdict rule match `review-schema.ts` and `verdict.ts`
- `rules/CLAUDE.md` contains no rule already present in Dozelia's `CLAUDE.md`

**Implementation Note**: After this phase passes, pause for manual confirmation before creating the GitHub repo.

---

## Phase 2: Repo and publish workflow

### Overview

Add the publish workflow, create the private repo, push, and let the workflow publish 0.1.0.

### Changes Required:

#### 1. Publish workflow

**File**: `.github/workflows/publish-ai-toolkit.yml`

**Intent**: Validate every push and PR; publish a new version on push to `main`.

**Contract**: triggers `push` to `main`, `pull_request`, `workflow_dispatch`; top-level `permissions: contents: read`;
job `validate` (checkout and setup-node pinned to the SHAs from `review.yml`, Node 22, each `skills/*/SKILL.md` has
frontmatter with `name` equal to its directory and a `description`, `rules/CLAUDE.md` exists, `node --check` on both
scripts, `npm test`, `npm pack --dry-run`); job `publish` needs `validate`, runs only on push to `main`, `permissions:
contents: read, packages: write`, setup-node with `registry-url: https://npm.pkg.github.com` and `scope: '@dozelia'`,
skip when `npm view @dozelia/ai-toolkit@<version>` succeeds, continue on `E404` only, otherwise fail;
`npm publish --ignore-scripts` with `NODE_AUTH_TOKEN: ${{ secrets.GITHUB_TOKEN }}`.

#### 2. Repository

**Intent**: Private home of the package.

**Contract**: `gh repo create Dozelia/ai-toolkit --private --source . --push` after the user approves; default branch
`main`.

### Success Criteria:

#### Automated Verification:

- Workflow file is valid YAML: `node -e` parse or `npx -y yaml-lint` equivalent
- The first push run is green in both jobs: `gh run list -R Dozelia/ai-toolkit`
- The package exists at 0.1.0: `gh api /orgs/Dozelia/packages/npm/ai-toolkit/versions --jq '.[].name'`
- A re-run of the workflow on the same version skips publishing and stays green

#### Manual Verification:

- Package page shows 0.1.0 linked to `Dozelia/ai-toolkit`, visibility private
- In package settings, "Manage Actions access" grants read to `Dozelia/dozelia` (for a possible future CI install)

**Implementation Note**: Pause for manual confirmation before touching the Dozelia repo.

---

## Phase 3: Dozelia as the first consumer

### Overview

Install 0.1.0 into a Dozelia worktree in copy mode and commit the result through a PR.

### Changes Required:

#### 1. Registry mapping

**File**: `.npmrc` (Dozelia root)

**Intent**: Map the `@dozelia` scope to GitHub Packages without any credential.

**Contract**: one line `@dozelia:registry=https://npm.pkg.github.com`; no `_authToken`. `npm ci` is unaffected because
no dependency uses the scope.

#### 2. Installed output

**Files**: `.claude/skills/dozelia-review/SKILL.md`, `CLAUDE.md` (new block after existing content),
`.claude/.ai-toolkit-manifest.json`

**Intent**: Result of `npx @dozelia/ai-toolkit@0.1.0` run from the worktree root after the user's one-time `npm login`.

**Contract**: installer output only; no hand edits. The existing `@przeprogramowani/10x-cli` block is unchanged.

### Success Criteria:

#### Automated Verification:

- The installer exits 0 and writes into the worktree, not the npx cache: `ls .claude/skills/dozelia-review
  .claude/.ai-toolkit-manifest.json`
- Exactly one toolkit block and the 10x-cli block intact: `grep -c 'BEGIN @dozelia/ai-toolkit' CLAUDE.md` equals 1 and
  `git diff CLAUDE.md` shows only additions
- No token in the repo: `git grep -n '_authToken'` returns nothing
- CI on the PR is green (`ci` and `smoke` jobs): `gh pr checks`

#### Manual Verification:

- The user ran `npm login` with a classic PAT locally; the token never appeared in chat or in the repo
- `/dozelia-review` shows up in a fresh Claude Code session in the worktree and produces findings plus a verdict on a
  small diff

**Implementation Note**: Pause for manual confirmation and the PR merge decision before Phase 4.

---

## Phase 4: Second version and update

### Overview

Release 0.2.0 with a small rules change and update the consumer, proving the release path and in-place block
replacement.

### Changes Required:

#### 1. Toolkit release

**Files**: `rules/CLAUDE.md`, `package.json` (toolkit repo)

**Intent**: One small rules addition and the version bump to 0.2.0, pushed to `main`.

**Contract**: `version: 0.2.0`; the workflow publishes it.

#### 2. Consumer update

**Files**: `CLAUDE.md`, `.claude/.ai-toolkit-manifest.json` (Dozelia)

**Intent**: Result of `npx @dozelia/ai-toolkit@0.2.0`, committed on the same branch/PR as Phase 3 or a follow-up
branch if that PR is merged.

**Contract**: the block is replaced in place (still one block), manifest version `0.2.0`.

### Success Criteria:

#### Automated Verification:

- Both versions are listed: `gh api /orgs/Dozelia/packages/npm/ai-toolkit/versions --jq '.[].name'` shows 0.2.0 and
  0.1.0
- Manifest version is 0.2.0 and `grep -c 'BEGIN @dozelia/ai-toolkit' CLAUDE.md` equals 1

#### Manual Verification:

- Screenshots taken: package page with the repo link, the package definition (`package.json`), the version list

---

## Testing Strategy

### Unit Tests:

- `node:test` suite in the toolkit repo covering install, idempotency, foreign blocks, single-marker refusal and exit
  codes, stale-skill removal, uninstall.

### Integration Tests:

- The publish workflow run (validate + publish + skip on re-run).
- The real `npx` install in a Dozelia worktree (Phase 3) and the update (Phase 4).

### Manual Testing Steps:

1. In a fresh session in the Dozelia worktree, run `/dozelia-review` on a diff with a swallowed error and check that
   error visibility scores ≤ 4 and the verdict is `REQUEST CHANGES`.
2. Run the `ai-toolkit-uninstall` bin (`npx -p @dozelia/ai-toolkit ai-toolkit-uninstall`) in a scratch copy and confirm `CLAUDE.md`
   returns to its pre-install content.

## References

- Related research: `context/changes/ai-toolkit/research.md`
- Review criteria: `tools/code-reviewer/src/review-schema.ts:5-91`, `tools/code-reviewer/src/verdict.ts:5-18`
- Pinned action SHAs: `.github/workflows/review.yml`
- Existing sentinel block: `CLAUDE.md:84-116`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Package contents, built and tested locally

#### Automated

- [x] 1.1 Installer tests pass: `npm test` — a8531bd
- [x] 1.2 Scripts parse: `node --check install.js && node --check uninstall.js` — a8531bd
- [x] 1.3 Pack contains only the listed files: `npm pack --dry-run` — a8531bd
- [x] 1.4 Each new test went red once against a deliberately broken installer, then green after restore — a8531bd

#### Manual

- [x] 1.5 `skills/dozelia-review/SKILL.md` criteria and verdict rule match `review-schema.ts` and `verdict.ts` — a8531bd
- [x] 1.6 `rules/CLAUDE.md` contains no rule already present in Dozelia's `CLAUDE.md` — a8531bd

### Phase 2: Repo and publish workflow

#### Automated

- [x] 2.1 Workflow file is valid YAML — 49ff839
- [x] 2.2 The first push run is green in both jobs — 49ff839
- [x] 2.3 The package exists at 0.1.0 — 49ff839
- [x] 2.4 A re-run of the workflow on the same version skips publishing and stays green — 49ff839

#### Manual

- [x] 2.5 Package page shows 0.1.0 linked to `Dozelia/ai-toolkit`, visibility private — 49ff839
- [x] 2.6 In package settings, "Manage Actions access" grants read to `Dozelia/dozelia` — 49ff839

### Phase 3: Dozelia as the first consumer

#### Automated

- [x] 3.1 The installer exits 0 and writes into the worktree, not the npx cache — 635b87d
- [x] 3.2 Exactly one toolkit block and the 10x-cli block intact — 635b87d
- [x] 3.3 No token in the repo — 635b87d
- [x] 3.4 CI on the PR is green (`ci` and `smoke` jobs) — 2b61980

#### Manual

- [x] 3.5 The user ran `npm login` with a classic PAT locally; the token never appeared in chat or in the repo — 2b61980
- [x] 3.6 `/dozelia-review` shows up in a fresh Claude Code session and produces findings plus a verdict — 2b61980

### Phase 4: Second version and update

#### Automated

- [x] 4.1 Both versions are listed — 8aba5e9
- [x] 4.2 Manifest version is 0.2.0 and exactly one toolkit block — 8aba5e9

#### Manual

- [x] 4.3 Screenshots taken: package page with the repo link, the package definition, the version list — 8aba5e9
