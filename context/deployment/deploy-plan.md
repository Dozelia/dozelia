---
project: dozelia
deployed_at: 2026-09-22
platform: Cloudflare Workers
production_url: https://10x-astro-starter.lukasz-golojuch-a55.workers.dev
account: lukasz.golojuch@gmail.com's Account (a55fe2d3ffff77ae1a1767f7509c6393)
worker_name: 10x-astro-starter
live_version: c4b5fe95-9beb-4346-9a98-b9b611aab13f
---

# Deploy plan — Dozelia on Cloudflare Workers

> Renamed from Vazumo (2026-09-23) — `vazumo.com` turned out to be already registered despite an earlier heuristic DNS check suggesting otherwise; `dozelia.com`/`dozelia.pl` confirmed available via real WHOIS. See `context/changes/rebrand/rebrand-plan.md`. The Worker/GitHub org references below still say `10x-astro-starter`/`Vazumo` until rebrand Phases 3–4 (Cloudflare/GitHub renames) actually execute — they're accurate as of this deploy, not yet updated.

Audit trail of what was actually deployed and verified, per `context/foundation/infrastructure.md`'s recommendation. Full step-by-step execution log (including everything found and fixed along the way) lives at `context/changes/deployment/deployment-plan.md`; this file is the summary for downstream milestone-planning skills.

## What's live

- **Production URL**: https://10x-astro-starter.lukasz-golojuch-a55.workers.dev (`*.workers.dev` subdomain — no custom domain, per MVP scope).
- **Live version**: `c4b5fe95-9beb-4346-9a98-b9b611aab13f`, verified via `npm run smoke` (8/8 pass) directly against production.
- **Secrets configured**: `SUPABASE_URL`, `SUPABASE_KEY` (anon key) via `wrangler secret put` / `wrangler versions secret put`.
- **GitHub repo**: https://github.com/Vazumo/vazumo, `master` branch, CI (`ci` + `smoke` jobs) green.
- **Supabase project**: cloud project in an EU region, Email auth provider enabled, email confirmation disabled (matches local dev, keeps automated smoke tests meaningful against real environments).

## Deploy workflow (manual promotion, no CI deploy job)

Per `tech-stack.md`'s `ci_default_flow: manual-promotion` hint — deploys are never automatic on push. The actual sequence used and intended for future deploys:

1. `npm run build`
2. `npx wrangler versions upload` — stages a new version at 0% traffic, returns a preview URL (`https://<8-char-version-prefix>-10x-astro-starter.lukasz-golojuch-a55.workers.dev`).
3. Manually verify against that preview URL before promoting:
   - Visit a route that goes through `src/middleware.ts` while logged out (e.g. `/dashboard`) — must redirect cleanly, not return `[object Object]`.
   - `BASE_URL=<preview-url> npm run smoke` — full auth flow against the real `workerd` runtime + real Supabase.
4. `npx wrangler versions deploy` — promotes the verified version to 100% traffic. **This and step 2's underlying `wrangler triggers deploy` (only needed once, to turn on `workers_dev`/`preview_urls`) are correctly gated by Claude Code's own permission classifier as production-facing actions — a human runs them, not the agent.**
5. Re-verify against the production URL (same checks as step 3).

## Two Workers-runtime risks: verified resolved

`infrastructure.md`'s Devil's Advocate/Pre-mortem flagged two hypothetical failure modes for this exact stack (Astro SSR + middleware + `@astrojs/cloudflare` + `nodejs_compat` + `@supabase/ssr`). Both were tested against a real deployed preview on 2026-09-22 and **do not reproduce**:

- **Astro-middleware-on-Workers bug** ([withastro/astro#14511](https://github.com/withastro/astro/issues/14511)): non-prerendered routes returning literal `[object Object]`. This repo's `compatibility_date` (`2026-05-08`) is past the auto-fix threshold; `disable_nodejs_process_v2` was not needed.
- **Supabase-SSR-on-Workers bug** ([supabase/supabase#37592](https://github.com/supabase/supabase/issues/37592)): `Dynamic require of "stream"`. `nodejs_compat` (already set) is sufficient with `@supabase/ssr@^0.12.7`.

## Bugs found and fixed during first deploy (not hypothetical — real, reproduced)

1. **`@astrojs/cloudflare` auto-injects unused `SESSION`/`IMAGES` bindings** — the `SESSION` KV binding had no namespace ID, which would auto-provision a KV namespace on first deploy and then fail every deploy after with `namespace already exists [code: 10014]` (matches [withastro/astro#15802](https://github.com/withastro/astro/issues/15802)). Fixed: `astro.config.mjs` sets `session: false` and `adapter: cloudflare({ imageService: "passthrough" })` (app uses neither feature).
2. **`workers_dev`/`preview_urls` default off** (Cloudflare 2025 security change) — a scaffolded `wrangler.jsonc` never generates a reachable URL or preview URL until both are explicitly enabled. Fixed: added both to `wrangler.jsonc`.
3. **`scripts/smoke.mjs` hardcoded `@example.com`** — an IETF-reserved domain ([RFC 2606](https://www.rfc-editor.org/rfc/rfc2606)) that hosted Supabase's GoTrue rejects as `"invalid"` ([supabase/auth#2702](https://github.com/supabase/auth/issues/2702)), even though local Supabase accepts it. Fixed: switched to `@gmail.com`.
4. **`.husky/pre-commit` existed but `core.hooksPath` was never wired** (no git history existed until this deploy). Fixed: added `"prepare": "husky"` to `package.json`.

## Rollback

- Command: `npx wrangler rollback <version-id>` — **always with an explicit version ID**, never bare.
  > **Confirmed incident, 2026-09-22**: a bare `wrangler rollback` (no argument) targeted the deployment immediately preceding the current one in history — on this young Worker, that was an empty placeholder auto-created by an earlier `wrangler secret put`, not a real prior build. Production served `500`s (Cloudflare error `1101`) for a few minutes until rolled forward to the known-good version ID above. See `infrastructure.md`'s risk register and Operational Story (corrected) for the full writeup.
- Rollback reverts Worker code only, never Supabase migrations — a schema change shipped alongside a bad deploy needs a separate manual migration rollback.

## Still open (non-blocking)

- `SUPABASE_URL`/`SUPABASE_KEY` not yet added as GitHub Actions repo secrets (optional — both are `optional: true` in `astro.config.mjs`, `ci` job build passes without them).
- Docker Desktop available locally but local `supabase start` parity testing not exercised in this deploy.
- Cloudflare Access on preview URLs deliberately not configured (per `infrastructure.md`'s minimal-permissions stance) — preview URLs are currently public if guessed/discovered.
- EU data-residency: Supabase project region is EU, but Cloudflare Workers still execute at whichever edge location routes the request — documented as an accepted MVP-scope gap, not resolved.
