# Cloudflare Workers deployment plan — Vazumo

Status: proposed, not yet executed.

## Context

`context/foundation/infrastructure.md` already picked **Cloudflare Workers** (zero migration cost, repo pre-wired with `@astrojs/cloudflare`) and wrote a "Getting Started" checklist plus a risk register. This plan turns that into an actually-executable, phase-by-phase sequence, and closes three gaps found while preparing it:

1. **No version control exists yet.** `git status` shows no `.git` in this working directory, even though `.github/workflows/ci.yml` already assumes a GitHub-hosted repo with `SUPABASE_URL`/`SUPABASE_KEY` repo secrets. Nothing can deploy, and CI can't run, until that exists. (This was already flagged once before and never acted on — see `context/changes/bootstrap-verification/verification.md`'s "Next steps": `git init (if you have not already)`.)
2. **`wrangler` isn't authenticated locally** (`wrangler whoami` → not logged in) and no Cloudflare deploy has ever happened.
3. **Two of infrastructure.md's risks are stale or incomplete**, found while double-checking GitHub issues and Cloudflare's changelog:
   - The bundle-size risk in the register (3 MiB compressed / free tier) is **outdated** — Cloudflare's [2026-09-04 changelog](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/) raised the limit to **64 MiB uncompressed on all plans, including free**. Good news, but the register should be corrected so it doesn't cause a false alarm later.
   - Two **undocumented, stack-specific failure modes** exist that infrastructure.md's generic risk register doesn't cover, both sourced from live GitHub issues against this exact combination (Astro SSR + middleware + `@astrojs/cloudflare` + `nodejs_compat` + `@supabase/ssr`):
     - **[withastro/astro#14511](https://github.com/withastro/astro/issues/14511)**: with `nodejs_compat` + `compatibility_date >= 2025-09-15` + **SSR routes that go through middleware** (this repo's `src/middleware.ts` runs on every request), non-prerendered routes can return literal `[object Object]` instead of rendered HTML. Fix is adding `disable_nodejs_process_v2` to `compatibility_flags`. This repo's `compatibility_date` (`2026-05-08`) is past the date where a related auto-fix (`fetch_iterable_type_support`) kicks in (`>= 2026-02-19`), so it _may_ already be fine — but it must be verified on a real deploy, not assumed.
     - **[supabase/supabase#37592](https://github.com/supabase/supabase/issues/37592)**: `@supabase/ssr` can throw `Dynamic require of "stream" is not supported` on Workers. The documented mitigation is exactly `nodejs_compat` (already set in `wrangler.jsonc:6`), so this is likely already covered — but again, only a real Workers-runtime deploy proves it. The repo's CI `smoke` job runs `astro preview` (Node dev server with a Cloudflare platform proxy), **not the real `workerd` runtime** — so a green CI run cannot rule either issue out. Only `wrangler dev`/a real preview deploy can.

Net effect: this plan front-loads exactly the checks that would catch these two issues on a real deploy, before any traffic depends on it, instead of finding them in production during the 3-week budget.

**Decisions locked in with the user:**

- Git/GitHub: **create it** (git init → GitHub repo → push → wire repo secrets).
- Deploy trigger: **manual, no GitHub Actions deploy job** — push to `master`, let CI (lint/build/smoke) go green, then a human runs `wrangler` deploy commands locally. No `CLOUDFLARE_API_TOKEN` ever goes into GitHub.
- Domain: **`*.workers.dev` subdomain for MVP**, no custom domain/DNS work.

Tracking convention below: `[AGENT]` = executable directly once approved, `[HUMAN]` = requires the account owner's credentials/browser (cannot be automated), `[VERIFY]` = a check with a pass/fail signal to confirm together.

---

## Phase 0 — Prerequisites: local tooling & Supabase project setup

Before touching Cloudflare or git, get the two external dependencies (CLI tooling, Supabase project) into a known-good state. Everything below assumes both are done.

### 0a. Local CLI tooling

- [x] `[VERIFY]` Node version checked: `node -v` → `v24.10.0` vs `.nvmrc`'s `22.14.0`. Mismatch confirmed non-blocking — no `nvm` installed locally, `npm run lint` runs clean despite the version gap, CI already pins 22 via `actions/setup-node`. Left as-is; revisit only if local/CI parity becomes an actual problem.
- [x] `[AGENT]` `npm install` — done (148 packages added, 0 vulnerabilities). Note: `EBADENGINE` warnings appeared for `astro-eslint-parser`/`eslint-plugin-astro` (want Node `^22.22.3 || ^24.16.0 || >=26.3.0`, current `v24.10.0` doesn't technically satisfy either range) — confirmed harmless, `npm run lint` runs clean regardless. Re-run `npm install` after any future `package.json` change.
- [x] `[VERIFY]` Wrangler confirmed via `npx wrangler --version` → `4.131.1`, matches pinned devDependency.
- [x] `[VERIFY]` Supabase CLI confirmed via `npx supabase --version` → `2.117.0`, satisfies `^2.23.4`.
- [x] `[HUMAN]` GitHub CLI installed and authenticated (`brew install gh` + `gh auth login`). Phase 1 can use `gh repo create`.
- [x] `[HUMAN]` Docker Desktop installed and running — ready for `npx supabase start` if local Supabase parity testing is wanted.

### 0b. Supabase project (cloud)

The repo currently has **no Supabase project wired up**. `supabase/config.toml` only configures the _local_ CLI stack (`supabase start`), and there's nothing under `supabase/migrations/` yet (auth-only starter, no custom tables so far). Production needs a real hosted project.

- [x] `[HUMAN]` Supabase account and project created.
- [x] `[VERIFY]` Provisioning finished, project dashboard loads.
- [x] `[HUMAN]` Credentials grabbed from **Project Settings → API** and added to `.dev.vars` locally (values not shared in chat, per the plan's own guidance).
- [x] `[HUMAN]` "Confirm email" disabled in the Supabase dashboard (Authentication → Providers → Email), matching local behavior. `npm run smoke` should now work unmodified against real preview/production URLs in Phase 7.
- [x] `[AGENT]` `SUPABASE_URL`/`SUPABASE_KEY` in hand and in `.dev.vars` — ready to feed into Phase 4 (production secrets via `wrangler secret put`).

---

## Phase 1 — Version control & repo plumbing

- [x] `[AGENT]` `git init`, initial commit of the current working tree. Reviewed staged files before committing (no `.env`/`.dev.vars`/`node_modules`/build output leaked — `.gitignore` confirmed working). Also found and fixed a real gap: `.husky/pre-commit` existed but `core.hooksPath` was never set (no git history existed to wire it into) — added `"prepare": "husky"` to `package.json` and ran it; verified lint-staged now runs on commit.
- [x] `[HUMAN]` GitHub repository created: https://github.com/Vazumo/vazumo.
- [x] `[AGENT]` Remote added (`origin` → `https://github.com/Vazumo/vazumo.git`), `master` pushed and tracking `origin/master`.
- [ ] `[HUMAN]` Add repo secrets in GitHub → Settings → Secrets and variables → Actions: `SUPABASE_URL`, `SUPABASE_KEY` (same values as `.dev.vars`). **Confirmed not yet set** (`gh secret list` returned empty) — currently non-blocking since both are `optional: true` in `astro.config.mjs` and the `ci` job's build step passed without them; the `smoke` job spins up its own local Supabase via the CLI and never needed these. Still worth adding for consistency/parity.
- [x] `[VERIFY]` Push triggered `.github/workflows/ci.yml` run `35790033693`: both `ci` (49s) and `smoke` (2m47s) jobs went green. Two harmless upstream annotations only (Node 20→24 runner deprecation, Ubuntu 24→26 migration notice) — no action needed.

## Phase 2 — Foundation-doc corrections (small, safe edits)

- [x] `[AGENT]` `context/foundation/infrastructure.md`: bundle-size risk row struck through and marked superseded (64 MiB uncompressed, all plans, per Cloudflare's 2026-09-04 changelog); Supabase-SSR risk row enriched with the confirmed `supabase/supabase#37592` citation; new risk row added for the Astro-middleware `[object Object]` bug (`withastro/astro#14511`); stale-hint risk row marked resolved.
- [x] `[AGENT]` `context/foundation/tech-stack.md`: `hints.deployment_target` corrected from `cloudflare-pages` to `cloudflare-workers`, with a one-line note explaining why.

## Phase 3 — Cloudflare account & Wrangler auth

- [x] `[HUMAN]` Cloudflare account confirmed: `lukasz.golojuch@gmail.com`'s Account (`a55fe2d3ffff77ae1a1767f7509c6393`).
- [x] `[HUMAN]` `npx wrangler login` completed.
- [x] `[VERIFY]` `npx wrangler whoami` confirms authenticated OAuth session. **Note**: default `wrangler login` grants a broad token (D1, Pages, AI, email, containers, etc.), not the narrowly-scoped "Workers-only" token `CLAUDE.md`'s production-access posture describes — acceptable for interactive personal use, but flagged so it isn't mistaken for a scoped token later (e.g. if ever put in CI). All commands in this plan stay Workers-only regardless.

## Phase 4 — Secrets wiring (local + production)

- [x] `[HUMAN]` `SUPABASE_URL`/`SUPABASE_KEY` (anon key, not service-role) obtained from the Supabase project.
- [x] `[AGENT]` `.dev.vars` created locally with both values (gitignored) — done earlier in Phase 0b.
- [x] `[HUMAN]` `npx wrangler secret put SUPABASE_URL` and `npx wrangler secret put SUPABASE_KEY` run interactively.
  > **Edge case**: per infrastructure.md, Workers secrets do **not** hot-reload. Any future rotation needs a fresh `wrangler secret put` **and** a fresh deploy, or the old value stays live.
- [x] `[VERIFY]` `npx wrangler secret list` confirms both `SUPABASE_KEY` and `SUPABASE_URL` are set (type `secret_text`, values not echoed).

## Phase 5 — Config hardening before first deploy

- [x] `[AGENT]` `wrangler.jsonc` compatibility settings confirmed deliberate: `compatibility_date: "2026-05-08"`, `compatibility_flags: ["nodejs_compat"]`. `disable_nodejs_process_v2` intentionally **not** added yet — reserved for Phase 6 if the `[object Object]` symptom actually reproduces.
- [x] `[AGENT]` `npm ls @astrojs/cloudflare` → `@astrojs/cloudflare@14.3.1`, confirmed Workers-targeting.
- [x] `[VERIFY]` `npm run build` succeeds, produces `dist/`.
- [x] `[VERIFY]` `npx wrangler deploy --dry-run --outdir=...` run. Bundle: 2033 KiB uncompressed / 448 KiB gzip — no size concern.
- [x] **New finding, fixed**: the dry-run's generated `dist/server/wrangler.json` showed `@astrojs/cloudflare` auto-injecting an `env.SESSION` KV binding **with no namespace `id`**, plus an `env.IMAGES` binding — neither declared in `wrangler.jsonc`, neither used by this app (no `Astro.session` or `astro:assets` calls anywhere in `src/`). Matches a live, still-open GitHub issue: [`@astrojs/cloudflare` still injects `SESSION` KV binding when sessions are disabled (withastro/astro#15802, reported 2026-03)](https://github.com/withastro/astro/issues/15802). Left as-is, a real `wrangler deploy` would auto-provision a KV namespace on the **first** deploy, then fail every deploy after that with `namespace already exists [code: 10014]` — which would have surfaced as a confusing failure in Phase 7, not Phase 6. Fixed in `astro.config.mjs`: `adapter: cloudflare({ imageService: "passthrough" })` + top-level `session: false`. Re-ran the dry-run: bindings table now shows only `env.ASSETS`. `npm run lint` and `npx astro check` both still pass clean. Committed as `df3c500`.

## Phase 6 — First deploy: preview version, not live traffic

Cloudflare Workers versioning lets you upload a build without routing any traffic to it yet — this is the natural "manual promotion" step tech-stack.md's `ci_default_flow: manual-promotion` hint asked for, without needing a GitHub Actions job.

- [x] `[AGENT]` `npx wrangler versions upload` — uploaded, version `c4b5fe95...` at 0% traffic. Preview URL had to be constructed manually (`https://<8-char-version-prefix>-<worker-name>.<subdomain>.workers.dev`) since Wrangler's CLI output doesn't print it — see the two config fixes below for why.
- [x] **New finding, fixed**: `workers_dev`/`preview_urls` defaulted to off (Cloudflare's 2025 security change), so no preview URL was ever generated and the base `*.workers.dev` route didn't exist. Added both to `wrangler.jsonc`. Applying it needed `npx wrangler triggers deploy`, which Claude Code's own permission classifier correctly blocked as a production-facing action (it activates the live route) — the user ran it themselves: `https://10x-astro-starter.lukasz-golojuch-a55.workers.dev`.
- [x] **New finding, discovered and fixed while staging the secret fix**: the user had set the wrong `SUPABASE_URL` value earlier. Fixing it via plain `wrangler secret put` was correctly refused by Wrangler ("latest version isn't currently deployed... use `wrangler versions secret put` instead") — used that instead, which updates the secret on a new staged version without auto-deploying it live. Also discovered `wrangler secret put` (used in Phase 4) auto-creates a placeholder Worker version and deploys it to 100% traffic immediately if none exists yet — worth knowing for any future secret rotation.
- [x] `[VERIFY]` Preview URL: `https://c4b5fe95-10x-astro-starter.lukasz-golojuch-a55.workers.dev`. Confirmed it's the real app (`<title>10x Astro Starter</title>`), not the placeholder.
  - [x] **Middleware/`[object Object]` check: PASSED.** `/dashboard` while logged out → clean `302` to `/auth/signin`. Confirms this repo's `compatibility_date` (`2026-05-08`) is past the auto-fix threshold; `disable_nodejs_process_v2` not needed.
  - [x] **Supabase SSR `stream` require check: PASSED.** Full signup → signin → signout flow works against real `workerd` + real hosted Supabase. No `Dynamic require of "stream"` error.
  - [x] **Two unrelated Supabase project misconfigurations found and fixed along the way** (not Cloudflare/Astro bugs): (1) the Email auth provider itself was toggled off in the dashboard (separate from "Confirm email") — user enabled **Authentication → Providers → Email → Enable email provider**; (2) `scripts/smoke.mjs` hardcoded `@example.com` for test emails, which hosted Supabase's GoTrue rejects outright as an IETF-reserved domain ([supabase/auth#2702](https://github.com/supabase/auth/issues/2702)) even though local Supabase accepts it — fixed to `@gmail.com` in the repo (real, non-reserved domain), so this isn't a one-off command, it's now correct for every future run.
  - [x] `BASE_URL=https://c4b5fe95-10x-astro-starter.lukasz-golojuch-a55.workers.dev npm run smoke` → **all 8 steps pass.**

## Phase 7 — Promote to production traffic

- [x] `[HUMAN]` `npx wrangler versions deploy` run — version `c4b5fe95-9beb-4346-9a98-b9b611aab13f` promoted to 100% production traffic. Correctly gated by Claude Code's permission classifier as a production action; user ran it.
- [x] `[VERIFY]` Production URL: `https://10x-astro-starter.lukasz-golojuch-a55.workers.dev`. `npm run smoke` against it → **all 8 steps pass**. Manual spot checks: home `200`, `/dashboard` `302` redirect (not `[object Object]`), unknown route `404`.
- [x] `[VERIFY]` `npx wrangler tail --status error` run for ~10s while generating real traffic — no errors logged.

## Phase 8 — Rollback drill (do this once, before it's needed for real)

- [x] `[VERIFY]` `npx wrangler deployments list` — confirmed only two real "deployment" entries existed: the Phase 4 placeholder (`e0a9c7ca`, auto-created by `wrangler secret put` before any real code was ever uploaded) and the real app (`c4b5fe95`, promoted in Phase 7).
- [x] `[HUMAN]` Ran plain `npx wrangler rollback` (no explicit target). **Real incident, not a drill**: it rolled back to `e0a9c7ca` — the empty placeholder, since that was the only "previous" deployment in history — and **production went down** (`500`, Cloudflare error code `1101`) until rolled forward.
  > **New finding, the actual lesson this drill was supposed to teach**: `wrangler rollback` with no argument targets whatever deployment immediately precedes the current one in history — it has no concept of "last known-good real version." On a Worker with only one real deploy behind it (true for any project early in its life, including this one), that "previous" deployment can be a throwaway placeholder rather than a meaningful prior build. **Always pass an explicit version ID** (`npx wrangler rollback <version-id>`) after checking `wrangler deployments list`, rather than trusting bare `wrangler rollback` to pick something sensible — especially on a young Worker.
- [x] `[HUMAN]` Rolled forward: `npx wrangler rollback c4b5fe95-9beb-4346-9a98-b9b611aab13f --message "roll forward: restore real app after rollback drill"` — explicit target this time. Confirmed restored: production `200`, full `npm run smoke` (8/8) green again.
  > **Edge case** (already flagged in infrastructure.md): rollback reverts Worker code only, never Supabase migrations. If a bad deploy shipped alongside a schema change, the schema needs a separate manual migration rollback.

## Phase 9 — Operational documentation handoff

- [ ] `[AGENT]` Write `context/deployment/deploy-plan.md` — the audit-trail artifact the Lesson 5 chain expects downstream, capturing: what was deployed, the two edge-case checks and their actual outcome (flags needed or not), the manual-promotion command sequence (`versions upload` → verify → `versions deploy`), rollback command reference, and the corrected risk register pointers from Phase 1.
- [ ] `[AGENT]` Note in that file whether `disable_nodejs_process_v2` ended up being needed — this is the single most useful fact for the next person (or agent session) touching this deploy.

---

## Verification summary (end-to-end)

0. CLI tooling confirmed working, Supabase cloud project exists with credentials in hand and email-confirmation behavior deliberately chosen (Phase 0).
1. GitHub Actions `ci` + `smoke` jobs green on push (Phase 1).
2. `wrangler versions upload` preview URL passes: middleware route renders correctly, full auth flow works, smoke test passes against the real preview URL (Phase 6) — this is the actual proof; CI alone doesn't cover it.
3. Production URL passes the same three checks post-promotion (Phase 7).
4. Rollback rehearsed successfully at least once (Phase 8).
5. `context/deployment/deploy-plan.md` exists and reflects what actually happened, not just what was planned (Phase 9).

## Out of scope (unchanged from infrastructure.md)

Docker, CI/CD auto-deploy pipeline, multi-region/HA, custom domain/DNS, Cloudflare Access on previews (documented as a deliberate deferral, not a default — matches infrastructure.md's Unknown Unknowns note on MCP/third-party trust boundaries), EU data-residency enforcement beyond documentation (Enterprise-only feature, not purchased for MVP).

## Sources checked while drafting this plan

- [Deploy larger Workers — up to 64 MiB for both free and paid plans (Cloudflare changelog, 2026-09-04)](https://developers.cloudflare.com/changelog/post/2026-09-04-increased-worker-size-limit/)
- [Cloudflare adapter returning `[object Object]` · withastro/astro#14511](https://github.com/withastro/astro/issues/14511)
- [`@supabase/ssr` on Cloudflare Workers: dynamic require of "stream" is not supported · supabase/supabase#37592](https://github.com/supabase/supabase/issues/37592)
- [You can now enable Access on a Worker or all Workers at once (Cloudflare changelog, 2026-08-14)](https://developers.cloudflare.com/changelog/post/2026-08-14-workers-access/)
- [Previews · Cloudflare Workers docs](https://developers.cloudflare.com/workers/previews/)
- [Pricing · Cloudflare Workers docs](https://developers.cloudflare.com/workers/platform/pricing/)
