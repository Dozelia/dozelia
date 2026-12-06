# Sources: code

- repo_root: /Users/lukaszgolojuch/projects/glp1-companion
- code_scope: . (single application)
- head: 4c3dd6d (dirty: `.claude/` agent files, `context/foundation/test-plan.md`, untracked `context/map/`, `context/changes/post-flow-analysis/` — no source files changed)
- path_alias: none

## Stack

- TypeScript, Astro 7 with server-side rendering on Cloudflare Workers (`@astrojs/cloudflare`)
- React 19 islands for interactive forms; Tailwind 4; shadcn/ui primitives
- Supabase (Postgres + Auth) through `@supabase/ssr` / `@supabase/supabase-js`; input validation with zod
- Tests: Vitest (unit, repo-scan, route-handler), pgTAP, Playwright, plain-Node smoke scripts

## Layers

| layer             | path patterns                                                                                                                                                     | notes                                                                                                                    |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| entry points      | `src/pages/api/**/*.ts`, `src/middleware.ts`, frontmatter of `src/pages/**/*.astro`                                                                               | form-post API routes redirect back to pages; pages load their own data in frontmatter; no jobs, queues or webhooks found |
| application logic | `src/lib/services/*.ts` (non-test), `src/lib/*.ts` (non-test, non-scan helpers)                                                                                   | pure functions plus page loaders; no separate domain layer                                                               |
| domain types      | `src/types.ts`, type declarations inside `src/lib/services/*.ts` and `src/lib/*.ts`                                                                               | no classes/entities directory                                                                                            |
| persistence       | `supabase/migrations/*.sql` (tables, constraints, triggers, RLS policies, functions), Supabase query calls inside `src/pages/**` and `src/lib/services/*.ts`      | no ORM; queries are inline builder calls                                                                                 |
| UI                | `src/pages/**/*.astro`, `src/components/**/*.{astro,tsx}`, `src/layouts/*.astro`; user-facing copy lives inline (Polish) and in `src/lib/errors.ts`               | `src/components/ui/` is generic shadcn                                                                                   |
| tests             | `src/**/*.test.ts`, `src/**/*.repo.test.ts`, `src/test/routes/*.route.test.ts`, `supabase/tests/database/*.test.sql`, `tests/e2e/*.spec.ts`, `scripts/smoke*.mjs` | useful as evidence of which rules are pinned                                                                             |

## Excluded

| path                                                                                                   | reason                                           |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------ |
| `context/domain/`                                                                                      | output of this analysis                          |
| `context/` (all other folders)                                                                         | documents, read by the docs agent only           |
| `.claude/`, `.husky/`, `.vscode/`, `.github/`                                                          | agent and developer tooling                      |
| `scripts/assert-local-supabase.mjs`, `scripts/push-email-templates.mjs`, `scripts/agent-hooks.test.ts` | dev/release tooling                              |
| `src/lib/color-scan.ts`, `src/lib/copy-scan.ts`, `src/lib/contrast.ts`                                 | UI lint helpers, not product logic               |
| `dist/`, `node_modules/`, `reports/`, `playwright-report/`, `test-results/`                            | generated or vendored                            |
| `CLAUDE.md`, `AGENTS.md`, `README.md`                                                                  | reference documents, read by the docs agent only |
