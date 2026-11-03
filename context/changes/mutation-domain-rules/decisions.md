# Decisions — mutation-domain-rules

## Implementation notes

- Phase 1: Stryker 10.1.1 with the Vitest runner works under Vitest 5.0.3 (dry run: 289 tests, 276 mutants in the five files), so the command-runner fallback was not needed.
- Phase 1 ADAPT: `supabase` was dropped from `ignorePatterns`. `src/lib/errors.test.ts:205` and `src/lib/summary-share.repo.test.ts:11-15` read `supabase/config.toml` and migrations, so the sandbox needs that folder.
- Runs used Node 22.23.4 via `npx -y node@22 node_modules/.bin/stryker run …` (machine default is Node 24.10.0; `.nvmrc` is 22.14.0).
- A failed Stryker run leaves its sandbox in `.stryker-tmp/` (seen after the first dry run). It is gitignored and excluded from `tsconfig.json`; `npx astro check` and `npm run lint` stayed green with it present.

## NEEDS HUMAN CHECK

- 1.5 (browser user): open `reports/mutation/mutation.html` after `npm run test:mutation` and confirm it lists only `cycle.ts`, `doses.ts`, `protein.ts`, `mealplan.ts` and `taper.ts`.
