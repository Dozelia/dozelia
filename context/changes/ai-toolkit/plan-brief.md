# Team AI Toolkit (@dozelia/ai-toolkit) — Plan Brief

> Full plan: `context/changes/ai-toolkit/plan.md`
> Research: `context/changes/ai-toolkit/research.md`

## What & Why

A private npm package, `@dozelia/ai-toolkit`, distributes the team's Claude Code assets: a `dozelia-review` skill and
team rules for `CLAUDE.md`. It is published from a new repo `Dozelia/ai-toolkit` to GitHub Packages, so every project
gets the same skill and rules from one versioned source instead of hand-copied files.

## Starting Point

Starter templates (installer, uninstaller, `package.json`, publish workflow) exist in `.claude/config-templates/`. The
Dozelia review criteria live only in the CI reviewer (`tools/code-reviewer`). Dozelia tracks `.claude/` in git and
deploys with a local `wrangler deploy`; CI has no registry auth.

## Desired End State

`Dozelia/ai-toolkit` publishes 0.1.0 and 0.2.0 through its workflow. Dozelia has the skill, a sentinel-marked rules
block and a manifest at 0.2.0, committed through a PR with green CI and no token anywhere. `/dozelia-review` reviews a
diff against the six criteria and ends with `APPROVE` / `REQUEST CHANGES` by the same rule the CI agent uses.

## Key Decisions Made

| Decision         | Choice                                                      | Why (1 sentence)                                                                 | Source   |
| ---------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------- | -------- |
| Distribution     | Model 1: GitHub Packages                                    | Team is on GitHub and uses only Claude Code; publish needs no secret.            | Plan     |
| Repo             | New private repo `Dozelia/ai-toolkit`                       | Package has its own release cycle; rules stay private.                           | Plan     |
| Skill name       | `dozelia-review`                                            | `code-review` collides with the built-in `/code-review` and a plugin skill.      | Research |
| Install mode     | `npx` copy, output committed                                | No token in CI or deploy; `.claude/` is already tracked.                         | Research |
| Project root     | `PROJECT_ROOT` → `INIT_CWD` → `node_modules` walk → `cwd`   | Under `npx` the template wrote into npm's cache.                                 | Research |
| Failure handling | Bin run exits 1; postinstall only warns                     | A failed copy must not look like success; `npm install` must never break.        | Plan     |
| Stale skills     | Remove skills from the previous manifest missing in the new | Otherwise a dropped skill lingers in consumers.                                  | Plan     |
| Skip check       | Only `E404` from `npm view` means "not published"           | Auth failures must fail the job, not trigger a doomed publish.                   | Research |

## Scope

**In scope:**

- Package files, `node:test` suite, README with the decision
- Publish workflow with pinned actions
- Private repo, versions 0.1.0 and 0.2.0
- Dozelia install and update through a PR

**Out of scope:**

- Dependency/postinstall install in Dozelia and any CI token
- Symlink dev mode, CodeArtifact or multi-tool variants
- Replacing or auto-syncing the CI reviewer, other consumers

## Architecture / Approach

The toolkit repo holds `skills/`, `rules/`, `install.js`, `uninstall.js`. On push to `main` the workflow validates and
publishes the new version with `GITHUB_TOKEN`. A developer with a one-time `npm login` (classic PAT,
`read:packages`) runs `npx @dozelia/ai-toolkit@<version>` in a consumer root. The installer copies the skills, replaces
its own `CLAUDE.md` block and writes `.claude/.ai-toolkit-manifest.json`. The developer then commits the result.

## Phases at a Glance

| Phase                   | What it delivers                                       | Key risk                                                  |
| ----------------------- | ------------------------------------------------------ | --------------------------------------------------------- |
| 1. Package, local       | All package files plus installer tests                 | Skill drifts from the CI criteria                         |
| 2. Repo and publish     | Private repo, workflow, 0.1.0 in GitHub Packages       | Package not linked to the repo, or publish auth fails     |
| 3. Dozelia consumer     | `.npmrc` scope line, installed output, PR              | Local registry login (PAT handled by the user only)       |
| 4. Second version       | 0.2.0 published and applied, screenshots               | Block duplicated instead of replaced                      |

**Prerequisites:**

- `gh` can create repos in the `Dozelia` org.
- The user can make a classic PAT with `read:packages`.
- The user approves the repo creation, every push and the PR merge.

**Estimated effort:** about 2 sessions across 4 phases.

## Open Risks & Assumptions

- GitHub Packages links a package to its repo through `repository` in `package.json`. If the link fails, the package
  appears unlinked and needs manual linking.
- The skill is a second copy of the CI criteria and can drift. The CI agent stays authoritative.

## Success Criteria (Summary)

- Two published versions are visible on the package page.
- Dozelia's PR adds the skill, the block and the manifest with green CI and no token.
- `/dozelia-review` gives findings and a verdict in a real session.
