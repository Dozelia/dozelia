---
project: vazumo
researched_at: 2026-09-21
recommended_platform: Cloudflare Workers
runner_up: Render
context_type: mvp
tech_stack:
  language: TypeScript/JavaScript
  framework: Astro 7 (SSR) + React 19 islands
  runtime: Cloudflare Workers (workerd), via @astrojs/cloudflare adapter
---

## Recommendation

**Deploy on Cloudflare Workers.**

The repo is already configured for it — `astro.config.mjs` targets the `@astrojs/cloudflare` adapter and `astro:env/server` for secrets — so this is the only researched platform requiring zero migration work. It scores highest on the agent-friendly criteria (CLI-first via `wrangler`, fully managed/serverless, `llms.txt`-published docs, deterministic deploy/rollback), comfortably covers the PRD's low-QPS/medium-user MVP scope on the free tier, and its GA Cron Triggers directly satisfy FR-005 (dose reminder) the way tech-stack.md already anticipated. The interview confirmed no persistent-connection requirement, removing the one reason to prefer a container platform (Fly.io/Railway/Render), and "prioritize DX" plus "no strong platform familiarity" both favor the path with the least new tooling to learn under a 3-week after-hours budget.

**Correction to tech-stack.md**: its `deployment_target: cloudflare-pages` hint is stale. Cloudflare deprecated Pages for new projects in April 2025 (maintenance mode only, no new features); Workers + Static Assets is now canonical, and `@astrojs/cloudflare` v14.3.2 no longer supports Pages deployment at all. The project's actual deploy target is **Cloudflare Workers**, not Pages — this file uses the corrected name throughout.

## Platform Comparison

| Platform           | CLI-first | Managed/Serverless | Agent-readable docs | Stable deploy API | MCP/Integration | Total |
| ------------------ | --------- | ------------------ | ------------------- | ----------------- | --------------- | ----- |
| Cloudflare Workers | Pass      | Pass               | Pass                | Pass              | Partial         | 4.5   |
| Fly.io             | Pass      | Partial            | Pass                | Pass              | Pass            | 4.5   |
| Vercel             | Pass      | Pass               | Partial             | Pass              | Partial         | 4     |
| Render             | Pass      | Partial            | Pass                | Partial           | Pass            | 4     |
| Netlify            | Partial   | Pass               | Pass                | Partial           | Partial         | 3.5   |
| Railway            | Partial   | Partial            | Pass                | Partial           | Partial         | 3     |

**Cloudflare Workers** — `wrangler deploy` / `wrangler rollback` / `wrangler tail` cover the full operational loop non-interactively. Fully serverless (V8 isolates, no container cold starts). Docs published as `llms.txt` at multiple scopes. Only partial mark: Cloudflare's ~16 official MCP servers launched as open beta (April 2025) with no per-server GA label confirmed at research time.

**Fly.io** — Ties on raw score (official MCP built into `flyctl`, full persistent-process support, GitHub-hosted docs) but scores Partial on "managed/serverless" since Fly Machines are raw VMs, not FaaS. Not reflected in the table but load-bearing for the recommendation: the repo has zero Docker/`fly.toml` today, so choosing Fly.io means authoring container tooling from scratch **and** swapping the Astro adapter to `@astrojs/node` — the highest migration cost of any candidate, with no free tier (removed Oct 2024).

**Vercel** — Full Astro SSR support via `@astrojs/vercel`, solid CLI, MCP in public beta. Scores Partial on agent-readable docs (platform docs aren't an open-source markdown repo, unlike Astro's own adapter docs). Critically, Hobby tier is restricted to non-commercial use per Vercel's Fair Use Guidelines — a real product for real users requires Pro at $20/mo. Also requires an adapter swap.

**Render** — No Dockerfile needed (native Node runtime buildpack); the `render` CLI is genuinely deploy-capable (`deploys create --wait`), not just a log viewer. Official MCP server is production-presented (not formally GA-labeled). Scores Partial on "managed/serverless" (long-running native-runtime web service, not FaaS) and on "stable deploy API" (no CLI rollback command — dashboard/API only). Requires an adapter swap to `@astrojs/node`.

**Netlify** — Full SSR support, docs are `.md`-suffixable. Rollback is dashboard-only (no CLI command), which costs it on both CLI-first and stable-deploy-API criteria. Netlify's official MCP server explicitly lists Claude Code support as "coming soon," not available today.

**Railway** — No Dockerfile needed via Railpack, but Astro SSR (`output: "server"`) isn't auto-detected as a web service — build/start commands must be set manually, and `railway redeploy` re-runs the latest deploy rather than offering true point-in-time rollback from the CLI. MCP server is new/evolving with no formal GA label.

### Shortlisted Platforms

#### 1. Cloudflare Workers (Recommended)

Wins on zero migration cost (already the project's configured adapter target), a scoring tie for best-in-class on four of five criteria, and a free tier that comfortably covers the PRD's low-QPS medium-user MVP scope. GA Cron Triggers directly implement the FR-005 dose-reminder feature the way tech-stack.md already planned.

#### 2. Render

The strongest container-free alternative if Cloudflare's edge-runtime quirks (see cross-check) become a real blocker: no Dockerfile, genuinely CLI-deployable, Frankfurt region fits the Poland/EU-only scope, official MCP server, and Cron Jobs (GA) cover the dose reminder equally well. Costs an adapter swap (`@astrojs/cloudflare` → `@astrojs/node`) and lacks CLI rollback.

#### 3. Vercel

Best raw Astro developer experience of the three, but the Hobby tier's non-commercial restriction forces Pro ($20/mo) for a real product, Hobby cron jobs are limited to once/day (relevant to FR-005), and it also requires an adapter swap. Kept as third choice for teams that specifically want Vercel's preview-deploy workflow.

## Anti-Bias Cross-Check: Cloudflare Workers

### Devil's Advocate — Weaknesses

1. `nodejs_compat` is a polyfill layer, not real Node — Supabase's `@supabase/ssr` or its transitive dependencies could hit edge-runtime-specific failures in production that don't reproduce in local `wrangler dev` (which has historically diverged from the real `workerd` runtime).
2. Bundle size is hard-capped (3MiB compressed on the free tier, 10MiB on paid) — Astro + React islands + shadcn/ui plus future meal-plan visualization libraries could exceed this mid-project, forcing an emergency plan upgrade or dependency audit under deadline pressure.
3. Health-data residency: Workers execute across Cloudflare's global edge by default; true EU data-residency controls (Regional Services / Data Localization Suite) are an Enterprise-tier feature — a real compliance gap for a health-data product that is explicitly Poland/EU-scoped and whose NFR states no third-party data sharing.
4. Debugging DX: no persistent filesystem, no traditional Node debugger attach — limited to `wrangler tail` and `console.log`, a real time cost for a solo dev debugging Supabase cookie-session issues on a tight after-hours schedule.
5. The Pages→Workers consolidation completed in 2025 means any pre-2025 tutorial, cached agent knowledge, or search result referencing `wrangler pages deploy` or Pages-specific env-var UI is now stale and could actively mislead debugging or onboarding.

### Pre-Mortem — How This Could Fail

The team deployed Vazumo on Cloudflare Workers assuming "it just works" since the starter came pre-wired with the adapter. Early on, nobody configured `nodejs_compat_v2` correctly, and a transitive dependency of `@supabase/ssr` that read `process.env` at module scope crashed silently on the edge — but not in local dev, which ran on Node directly. The bug shipped and cost a week of after-hours debugging against production logs alone, eating most of the 3-week budget. Separately, nobody validated Cloudflare's EU data-residency posture; a user asked where their health data was processed, and the honest answer — "wherever Cloudflare's edge routes the request, possibly outside the EU by default" — became a compliance blocker right before the hard deadline. Meanwhile, as nausea-day meal images and icon assets were added, the bundle crept past the free-tier ceiling, forcing a rushed mid-sprint plan upgrade and dependency audit. What was sold as "zero-config" turned into two separate emergency fixes discovered only in production.

### Unknown Unknowns

- Free-tier limits are _CPU_ time (10ms default per invocation), not wall-clock — nontrivial meal-plan recommendation logic could hit CPU caps in ways that look like random 500s under load, which isn't obvious from the pricing page.
- Secrets (`astro:env/server` → Wrangler secrets) don't hot-reload — rotating one requires `wrangler secret put` plus a fresh deploy, unlike platforms with live env-var updates.
- Cloudflare's official MCP servers are remote/hosted, not local — using them grants a third-party-hosted endpoint read/write access to the account's Workers/DNS/observability data, a different trust model than a local CLI wrapper; worth a deliberate decision rather than a default.
- `wrangler dev`'s Node-compatibility simulation has historically diverged from production `workerd` behavior around exactly the surface Supabase's SSR client touches — "it worked in dev" is a weaker signal here than on a platform running literal Node in both places.
- The adapter (`@astrojs/cloudflare` v14.3.2) already dropped Pages support — any cached knowledge assuming Pages-specific deployment steps is now actively wrong on a fast-moving platform.

**Decision**: proceed with Cloudflare Workers, risks recorded in the risk register below.

## Operational Story

- **Preview deploys**: Cloudflare Workers supports preview URLs per deployment via `wrangler versions upload` (staged, not live) and Workers Builds' automatic PR previews when connected to GitHub; no built-in access gate exists — if a preview needs to stay private, add Cloudflare Access manually (not configured by default).
- **Secrets**: `SUPABASE_URL` / `SUPABASE_KEY` are declared in `astro.config.mjs`'s `env.schema` and resolved via `astro:env/server`. Production values are set with `wrangler secret put <NAME>`, stored encrypted in Cloudflare's platform (not readable back via CLI); local dev uses `.dev.vars` (gitignored). Rotation requires `wrangler secret put` followed by a fresh `wrangler deploy` — no hot-reload.
- **Rollback**: `wrangler deployments list` to find a prior version, then `wrangler rollback [deployment-id]` — reverts instantly to that version's code (does not revert Supabase migrations; a schema change that shipped alongside a bad deploy needs a manual migration rollback too).
- **Approval**: routine deploys (`wrangler deploy`) and rollbacks are safe for unattended/agent execution. Human-only: rotating `SUPABASE_KEY` (breaks all active sessions until redeployed), any Supabase migration that drops or renames a column, and enabling/disabling Cloudflare Access on a preview URL.
- **Logs**: `wrangler tail --format json` for live runtime logs; `wrangler tail --status error` to filter to failures only. CI build/deploy logs are visible via the Cloudflare dashboard's Workers Builds tab or the `workers_builds` MCP server if that trust boundary is accepted (see Unknown Unknowns).

## Risk Register

| Risk                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Source                                                                | Likelihood | Impact | Mitigation                                                                                                                                                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Health data processed outside the EU by default (no data-residency guarantee on free/paid non-Enterprise tiers)                                                                                                                                                                                                                                                                                                                                                                                                        | Devil's advocate                                                      | M          | H      | Document this explicitly in the privacy policy / consent flow before launch; revisit Cloudflare's Data Localization Suite pricing if EU-only processing becomes a hard legal requirement rather than a preference.                                    |
| ~~`nodejs_compat` polyfill gap causes a Supabase SSR failure that only reproduces in production~~ — **verified resolved 2026-09-22**: ran the full signup → signin → dashboard → signout flow against a real `wrangler versions upload` preview URL (real `workerd`, real hosted Supabase). No `Dynamic require of "stream"` error; `@supabase/ssr@^0.12.7` works cleanly with `nodejs_compat`. [supabase/supabase#37592](https://github.com/supabase/supabase/issues/37592) does not reproduce on this version combo. | Devil's advocate / Pre-mortem / Research finding, verified 2026-09-22 | —          | —      | Resolved. Re-verify with `npm run smoke` against a real preview URL if `@supabase/ssr` or the compatibility date ever change.                                                                                                                         |
| ~~Non-prerendered SSR routes through Astro middleware can return literal `[object Object]`~~ — **verified resolved 2026-09-22**: visited `/dashboard` logged out on a real preview URL, got a clean `302` to `/auth/signin`, not `[object Object]`. Confirms this repo's `compatibility_date` (`2026-05-08`) is past the `fetch_iterable_type_support` auto-fix threshold. [withastro/astro#14511](https://github.com/withastro/astro/issues/14511) does not reproduce; `disable_nodejs_process_v2` was not needed.    | Research finding, verified 2026-09-22                                 | —          | —      | Resolved. Re-verify if `compatibility_date` is rolled back or `@astrojs/cloudflare` is downgraded.                                                                                                                                                    |
| `@astrojs/cloudflare` auto-injects an `env.SESSION` KV binding (no namespace `id`) and an `env.IMAGES` binding into every build, even though this app uses neither Sessions nor `astro:assets` — would auto-provision a KV namespace on first real deploy, then fail every deploy after with `namespace already exists [code: 10014]`. Matches [withastro/astro#15802](https://github.com/withastro/astro/issues/15802) (still open, 2026-03).                                                                         | Research finding, discovered 2026-09-22                               | —          | —      | **Fixed**: `astro.config.mjs` sets `adapter: cloudflare({ imageService: "passthrough" })` and top-level `session: false`. Verified via `wrangler deploy --dry-run` that only `env.ASSETS` remains.                                                    |
| Cloudflare's 2025 security change defaults `workers_dev`/`preview_urls` to **off** — a `wrangler.jsonc` scaffolded before that change never generates a reachable URL or per-version preview URL, silently blocking exactly the pre-promotion verification this risk register recommends.                                                                                                                                                                                                                              | Research finding, discovered 2026-09-22                               | —          | —      | **Fixed**: added `"workers_dev": true` and `"preview_urls": true` to `wrangler.jsonc`. Applying it required `wrangler triggers deploy`, which Claude Code's own auto-mode classifier correctly gated as production-facing — a human ran it.           |
| `scripts/smoke.mjs` hardcoded `@example.com` for test signup emails — Supabase Auth (GoTrue) rejects IETF-reserved domains (RFC 2606: `example.com/net/org`, `.test`, `.invalid`, `.localhost`) as `"invalid"` on real hosted projects, confirmed via [supabase/auth#2702](https://github.com/supabase/auth/issues/2702). Local self-hosted Supabase doesn't enforce this, so CI's `smoke` job passed while every real-Supabase run would fail, unrelated to any Cloudflare/Astro config.                              | Research finding, discovered 2026-09-22                               | —          | —      | **Fixed**: `scripts/smoke.mjs` now uses `@gmail.com` (real, non-reserved domain).                                                                                                                                                                     |
| ~~Worker bundle exceeds the 3MiB free-tier cap as meal-plan/UI assets grow~~ — **superseded 2026-09-22**: Cloudflare raised the Worker size limit to [64 MiB uncompressed on all plans, including free, as of 2026-09-04](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/). No longer a near-term risk at this project's scale; kept here (struck through) so the correction is traceable rather than silently deleted.                                                       | Devil's advocate / Pre-mortem (superseded by Research finding)        | L          | L      | No action needed now. If a future dependency genuinely balloons the bundle past 64 MiB, `wrangler deploy --dry-run --outdir` still catches it before a real deploy.                                                                                   |
| CPU-time limits (not wall-clock) cause intermittent 500s under load if meal-plan recommendation logic grows compute-heavy                                                                                                                                                                                                                                                                                                                                                                                              | Unknown unknowns                                                      | L          | M      | Keep the protein/meal-matching algorithm a simple lookup/filter over a small static dataset (matches PRD's `data_volume: small`); if it ever needs real computation, move it to a scheduled precomputation via Cron Triggers rather than per-request. |
| Cloudflare's official MCP servers are remote-hosted, granting a third party read/write access to account-level Workers/DNS/observability data if connected                                                                                                                                                                                                                                                                                                                                                             | Unknown unknowns                                                      | L          | M      | Don't connect Cloudflare's MCP servers by default; if used, scope the API token narrowly (Workers-only, this project, no DNS/billing) per the org's minimal-permissions posture.                                                                      |
| ~~tech-stack.md's `deployment_target: cloudflare-pages` hint is stale and could mislead future agent sessions into using deprecated Pages commands~~ — **resolved 2026-09-22**: `hints.deployment_target` corrected to `cloudflare-workers` in `context/foundation/tech-stack.md`.                                                                                                                                                                                                                                     | Research finding                                                      | —          | —      | Resolved, no further action.                                                                                                                                                                                                                          |

## Getting Started

1. Confirm the adapter version already installed matches current guidance: `npm ls @astrojs/cloudflare` should show `^14.x` (targets Workers, not Pages, per this research).
2. Authenticate Wrangler once: `npx wrangler login`.
3. Set local secrets in `.dev.vars` (already gitignored per CLAUDE.md): `SUPABASE_URL=...` and `SUPABASE_KEY=...`.
4. Add Cloudflare Cron Triggers for the FR-005 dose reminder in `wrangler.jsonc`'s `triggers` array once that feature is implemented — do not build it as a long-running process.
5. First deploy: `npm run build && npx wrangler deploy`. Set production secrets first with `npx wrangler secret put SUPABASE_URL` and `npx wrangler secret put SUPABASE_KEY` (must be set before the first production request touches an auth route, per CLAUDE.md's note that middleware redirects to `/auth/signin` when Supabase is unconfigured rather than erroring clearly).
6. Verify with `npm run smoke` (`scripts/smoke.mjs`) against the deployed URL via `BASE_URL=<deployed-url> npm run smoke`.

## Out of Scope

The following were not evaluated in this research:

- Docker image configuration
- CI/CD pipeline setup
- Production-scale architecture (multi-region, HA, DR)
