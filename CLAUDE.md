# Rules for AI

This file provides guidance to AI Agent when working with code in this repository.

This repo is **Dozelia**, a Polish-language GLP-1 therapy companion: dose journal with cycle day, adaptive meal plan with a protein target and nausea mode, weight log, taper schedule, timeline, and a doctor summary with export and revocable share links. Product spec and requirements: @context/foundation/prd.md.

Domain knowledge: @docs/domain/README.md (start with the glossary; use its business terms when naming code).

## Commands

- `npm run dev` — start dev server (Cloudflare workerd runtime)
- `npm run build` — production build (SSR via `@astrojs/cloudflare`)
- `npm run preview` — preview production build
- `npm run lint` — ESLint with type-checked rules
- `npm run lint:fix` — auto-fix lint issues
- `npx astro check` — type-checks `.astro` files (not an npm script; runs as its own CI step)
- `npm test` — Vitest unit tests for pure logic in `src/lib/` (colocated `*.test.ts`)
- `npm run deps:check` — dependency-cruiser over `src`, `scripts`, `tests` with `.dependency-cruiser.cjs`; project rules on top: `src/lib` never imports pages/layouts/components, `src/lib/services` imports the Supabase client only as a type, `components/ui` stays generic. It cannot parse `.astro` files, so imports from pages and `.astro` components are invisible to it. `npm run deps:graph` writes a Mermaid folder graph to `reports/dependency-graph.mmd`. Not in CI.
- `npm run test:mutation` — Stryker on the cycle, doses, protein, mealplan and taper services. Run it ad hoc before merging a rule change there. It is not in CI and has no score target. Triage survivors per @context/foundation/test-plan.md §6.8.
- `npm run format` — Prettier (includes prettier-plugin-astro + prettier-plugin-tailwindcss)
- `npm run test:db` — pgTAP tests in `supabase/tests/` against local Supabase (`npx supabase start` first); proves RLS isolation between two accounts and (catalog-driven) that account deletion cascades to every user table; runs in CI's `smoke` job.
- `npm run smoke` — dependency-free auth-flow smoke test (`scripts/smoke.mjs`, ends by deleting its own account via `/api/account/delete`, so the server needs `SUPABASE_SERVICE_ROLE_KEY`) against a running server, `BASE_URL` env (default `http://localhost:4321`). Run after dependency upgrades; CI runs it against the production preview with a local Supabase. Both smoke scripts refuse non-local Supabase: `scripts/assert-local-supabase.mjs` exits 2 before any request unless `BASE_URL` and every `SUPABASE_URL` in the environment and the cwd's `.dev.vars*` / `.env*` files are local. It cannot see a server started from another directory, so run the preview from the same worktree.
- `npm run smoke:isolation` — cross-account isolation smoke (`scripts/smoke-isolation.mjs`): two accounts, B attacks A's ids and is leak-checked, then A's share links go through revoke and deletion; deletes both accounts, also after a failed step. Local Supabase only (same guard). Runs in CI's `smoke` job after `smoke`. Adding a step: @context/foundation/test-plan.md §6.9.
- `npm run test:e2e` — Playwright E2E (`tests/e2e/`, Chromium; install once with `npx playwright install chromium`): 11 tests over the auth gate and validation, first session, share link and copy fallbacks, delete guard, dose edit/delete and weight → protein. Builds and previews locally on :4321 (CI reuses the `smoke` job's preview); creates and deletes its own users and fails above 10 Supabase Auth requests per run; refuses non-local Supabase, including the build's `dist/server/.dev.vars`. Run from a worktree with a local `.dev.vars`. Writing a spec: @context/foundation/test-plan.md §6.7.
- `npm run emails:check` / `npm run emails:apply` — compare / push the Polish auth email templates (`supabase/templates/` + `config.toml`) to the production Supabase project via the Management API; needs `SUPABASE_ACCESS_TOKEN` + `SUPABASE_PROJECT_REF`. Local template changes do not reach production until applied.

Pre-commit hooks: husky + lint-staged runs `eslint --fix` on `*.{ts,tsx,astro}` and `prettier --write` on `*.{json,css,md}`.

## How we test

Pick the cheapest layer that can see the failure; recipes are in @context/foundation/test-plan.md §6.

- Pure rule (cycle, doses, protein, meal plan, taper) → unit test next to the module, `npm test` (§6.1); before merging a rule change, `npm run test:mutation` (§6.8).
- UI contract over source files (colour tokens, copy) → repo-scan test, `src/lib/*.repo.test.ts` (§6.3).
- API route error branch → hermetic route-handler test, `src/test/routes/` (§6.6).
- RLS, constraint, trigger or cascade → pgTAP, `npm run test:db` (§6.2).
- Server flow over HTTP → `npm run smoke` (§6.4); two accounts or share leaks → `npm run smoke:isolation` (§6.9).
- Behaviour that needs a real browser (islands, inline scripts, clicks, reloads) → Playwright, `npm run test:e2e` (§6.7).
- Agent hooks → `npm run test:hooks` (§6.5).

Every new test must be seen to fail once: break exactly the protected behaviour, watch that test go red, restore. Smoke and E2E create real accounts, so they run only against local Supabase from a worktree whose `.dev.vars` came from `npx supabase status -o env`.

## Architecture

**Astro 7 SSR app** with React 19 islands, Tailwind 4, Supabase auth, and shadcn/ui components. Deployed to Cloudflare Workers.

### Rendering mode

Full server-side rendering (`output: "server"` in astro.config.mjs). All pages are server-rendered by default. API routes must export `const prerender = false`.

### Auth flow

- `src/lib/supabase.ts` — creates a Supabase SSR client using `@supabase/ssr` with cookie-based sessions. Uses `astro:env/server` for `SUPABASE_URL` and `SUPABASE_KEY` (server-only secrets declared in astro.config.mjs `env.schema`).
- `src/middleware.ts` — runs on every request, resolves the current user, attaches to `context.locals.user`. Redirects unauthenticated users away from routes listed in `PROTECTED_ROUTES`.
- API endpoints: `src/pages/api/auth/{signin,signup,signout}.ts`
- Auth pages: `src/pages/auth/{signin,signup,confirm-email}.astro`
- Protected page example: `src/pages/dashboard.astro`
- `SUPABASE_URL`/`SUPABASE_KEY` are declared `optional: true`. When unset, `createClient()` in `src/lib/supabase.ts` returns `null` and `src/lib/config-status.ts` flags Supabase as unconfigured for the UI — but `src/middleware.ts` still redirects protected routes to `/auth/signin`, so auth flows appear broken (not erroring) until Supabase is actually running.

### Key conventions

- **Path alias**: `@/*` maps to `./src/*` (tsconfig paths).
- **Astro components** for static content/layout; **React components** only when interactivity is needed.
- **Tailwind class merging**: use the `cn()` helper from `@/lib/utils` (clsx + tailwind-merge) for conditional/merged class names. Do not concatenate class strings manually.
- **shadcn/ui**: components live in `src/components/ui/`, "new-york" style variant. Install new ones with `npx shadcn@latest add [name]`.
- **API routes**: use uppercase `GET`, `POST` exports; validate input with zod.
- **Supabase migrations**: `supabase/migrations/` using naming format `YYYYMMDDHHmmss_short_description.sql`. Always enable RLS on new tables with granular per-operation, per-role policies.
- **React**: no Next.js directives ("use client" etc.). Extract hooks to `src/components/hooks/`.
- **Services/helpers** go in `src/lib/` (or `src/lib/services/` for extracted business logic).
- **Shared types** (entities, DTOs) go in `src/types.ts`.
- **UI colours**: take colours only from the tokens in `src/styles/global.css` (including `success`, `warning`, `info` and `destructive`); do not use palette classes, `white`/`black` or hex values in views. Build shared pieces from `src/components/ui/` (add with `npx shadcn@latest add`). `warning` is only a solid `bg-warning text-warning-foreground` fill with an icon and a label, never a text colour or tint. `src/lib/color-scan.repo.test.ts` enforces this for every `.astro`/`.tsx` under `src/` (found by walking the tree, so new files are covered); an exception needs an allow-list entry there with a reason and exact count.

### Environment

- Node.js v22.14.0 (see `.nvmrc`)
- Env vars: `SUPABASE_URL`, `SUPABASE_KEY` (copy `.env.example` to `.env` for Node, or `.dev.vars` for Cloudflare local dev)
- `SUPABASE_SERVICE_ROLE_KEY` — required only for account deletion; in production set via `npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY`
- Local Supabase: `npx supabase start` (requires Docker)
- Cloudflare local dev: secrets go in `.dev.vars` (gitignored)
- Deploy: `npx wrangler deploy` (requires Cloudflare account + `wrangler` auth)

## CI

GitHub Actions workflow (`.github/workflows/ci.yml`) runs lint + build on every push and PR to master. Requires `SUPABASE_URL` and `SUPABASE_KEY` repository secrets for the build step.
`.github/workflows/review.yml` runs the AI code review (`tools/code-reviewer`, README "In CI") on every PR to master; needs the `OPENROUTER_API_KEY` secret, re-run by adding the `ai-cr:review` label, advisory only.
<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 3, Lesson 5 (Debugging)

Turn a failure into a fix the agent can defend: evidence first, then a failing test, then the fix.

```
signal (monitoring | log | flaky E2E | stack trace) -> gather evidence -> reproduce -> failing test -> fix -> verify
```

### Task Router - Where to start

| Skill                                                            | Use it when                                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/10x-frame`                                                     | The report arrives as "bug + proposed fix". Check that the observed symptom and the stated cause actually match before anyone fixes anything.                                                                                                                    |
| `/10x-new` -> `/10x-research` -> `/10x-plan` -> `/10x-implement` | The fix is more than a one-liner. Research collects the evidence; the plan starts with the failing regression test.                                                                                                                                              |
| `/10x-tdd`                                                       | Writing the regression test that reproduces the bug before the fix.                                                                                                                                                                                              |
| `/10x-e2e`                                                       | The bug only shows up in the running app. Reproduce it in the browser and keep that test.                                                                                                                                                                        |
| `/10x-observability-audit`                                       | Errors are missing, noisy or impossible to diagnose in production. It audits the critical flows for code that hides failures and writes a dated report under `context/audits/observability/`. Use `--verify <report>` to re-check an earlier report after fixes. |

### Hard rules

- **Evidence before a hypothesis.** Use what the error tracker, the logs, a reproduction and the code each show. Never guess a cause from the stack trace alone.
- **The bug becomes a failing test first.** The fix is done when that test goes from red to green and stays in the suite.
- **Never hide the evidence.** No empty `catch`, no ignored promise rejections, no failures turned into redirects or `200`s, no dropped error causes. If the fix needs a `catch`, it logs or reports the error with its cause.
- **Fix the cause, not the test.** Don't edit an assertion to match the new behaviour unless the requirement itself changed.

### Lesson boundaries

- `/10x-observability-audit` reads code and writes a report. It never changes the audited code. Fixing what it finds goes through the change chain.
- Choosing a monitoring vendor is `/10x-infra-research`, not this lesson.

<!-- END @przeprogramowani/10x-cli -->

<!-- BEGIN @dozelia/ai-toolkit -->

## Team rules (@dozelia/ai-toolkit)

This block is written by `npx @dozelia/ai-toolkit`; hand edits are overwritten on the next update. Change it in the
`Dozelia/ai-toolkit` repo and release a new version.

| Skill             | Run it when                                                                                                                                                     |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dozelia-review` | Before opening or updating a PR to `master`: reviews `git diff origin/master...HEAD` (or `gh pr diff <n>`) against the six CI review criteria and verdict rule. |

- Run `/dozelia-review` before opening a PR and fix its Critical findings before pushing. It diffs against
  `origin/master` after `git fetch origin`; a stale local `master` is not the base.
- When `/dozelia-review` and the CI reviewer (`review.yml`) disagree, the CI reviewer is right; propose the fix to the
  skill in `Dozelia/ai-toolkit` instead of editing `.claude/skills/dozelia-review/` here.
- The committed `.npmrc` holds only `@dozelia:registry=https://npm.pkg.github.com`. Never write an `_authToken` into it;
  the GitHub Packages token lives in the user-level `~/.npmrc` from `npm login`.
- Update the toolkit only with `npx @dozelia/ai-toolkit@<version>` from the repo root, and commit `CLAUDE.md`,
  `.claude/skills/` and `.claude/.ai-toolkit-manifest.json` together. Do not add the package to `package.json`: CI
  has no GitHub Packages token.

<!-- END @dozelia/ai-toolkit -->
