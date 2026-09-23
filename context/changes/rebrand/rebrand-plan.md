# Rebrand: Vazumo → Dozelia

Status: Phases 0, 1, 2, 6 done. **Phases 3–5 and 7 deliberately paused (2026-09-23), resume when convenient** — Phase 3's Cloudflare dashboard rename hit a real snag (see note in Phase 3 below) and the user chose to defer the remaining Cloudflare/GitHub/Supabase renames to a later session rather than push through now. Nothing is broken in the meantime: production is still live and unaffected under the old `10x-astro-starter` name/URL.

## Context

`dozelia.com` and `dozelia.pl` are both confirmed available (WHOIS-verified 2026-09-23). The project name is changing from **Vazumo** to **Dozelia** everywhere — codebase, Cloudflare Worker, GitHub repo, Supabase project, and all foundation docs. This plan was built by grepping the actual repo for every "Vazumo" / "10x-astro-starter" reference rather than guessing, so the scope below is what genuinely needs to change, not a generic rename checklist.

**Time-sensitive**: register `dozelia.com` and `dozelia.pl` now, before anything else. WHOIS availability isn't a hold — anyone can register either while this plan is being executed.

Tracking convention: `[AGENT]` = executable directly, `[HUMAN]` = needs your account/browser/payment, `[VERIFY]` = pass/fail check.

---

## Phase 0 — Register the domains

- [x] `[HUMAN]` Registered `dozelia.com`, `dozelia.pl`, and `dozelia.com.pl` (bonus defensive registration, not in the original plan) via home.pl. `[VERIFY]`: confirmed live via direct registry WHOIS (Verisign / NASK), all created 2026-09-23.

## Phase 1 — Decide rename scope

- [x] `[HUMAN]` Decided: rename **both** the GitHub org/account and the repo. `github.com/Vazumo` → `github.com/Dozelia`, repo → `github.com/Dozelia/dozelia`.

## Phase 2 — Codebase rebrand

Every file that currently says "Vazumo" or "10x-astro-starter" (found via repo-wide grep, not guessed):

- [x] `[AGENT]` `package.json`: `"name": "10x-astro-starter"` → `"name": "dozelia"`.
- [x] `[AGENT]` `wrangler.jsonc`: `"name": "10x-astro-starter"` → `"name": "dozelia"` (does **not** touch Cloudflare by itself — the live Worker is still `10x-astro-starter` until Phase 3's dashboard rename).
- [x] `[AGENT]` `src/layouts/Layout.astro:10`: default page `<title>` `"10x Astro Starter"` → `"Dozelia"`.
- [x] `[AGENT]` `src/components/Welcome.astro:23`: visible homepage text `"10x Astro Starter"` → `"Dozelia"`.
- [x] `[AGENT]` `supabase/config.toml`: `project_id = "10x-astro-starter"` → `"dozelia"`.
- [x] `[AGENT]` `astro.config.mjs`: set `site: "https://dozelia.com"` — bonus fix, sitemap integration now actually generates `sitemap-index.xml` instead of skipping (it was silently skipping before due to the missing option, unrelated to the rebrand but caught while touching this file).
- [x] `[AGENT]` `README.md`: title swapped to "Dozelia"; rest of the content (setup/deploy instructions) left as-is per the out-of-scope note below.
- [x] `[VERIFY]` `npm run build`, `npm run lint`, `npx astro check` all pass. Built server chunk (`dist/server/chunks/index_*.mjs`) contains only `"Dozelia"`, no leftover `"10x Astro Starter"`. Committed as `736a9bd`.
- [ ] **Do NOT touch**: `.claude/skills/**` (the 10x toolkit's own internal registry/config files — not project branding, referencing the original `10x-astro-starter` template by design), `src/lib/config-status.ts`'s docs URL (correctly points to the real upstream starter template's own README, not this project), `context/changes/bootstrap-verification/verification.md` (historical audit log of the actual bootstrap event — rewriting it would be revisionist; it's supposed to say what happened, not what's current).

## Phase 3 — Cloudflare Worker rename

**Paused 2026-09-23, resume here.** Checked the actual dashboard (Settings → General → Name): the `10x-astro-starter` field showed no edit affordance, and "Danger zone" only offers "Delete Worker" — no "Rename". This contradicts some general web guidance about dashboard rename being available; either it's not exposed for this Worker/account, or it requires clicking directly into the text field (unconfirmed — we stopped before testing that further). **Next time**: try clicking directly into the Name field first: if it's genuinely not editable, skip straight to the documented fallback below (CLI recreate-and-migrate) rather than re-searching for a rename option that may not exist in the current dashboard.

- [ ] `[HUMAN]` Rename the Worker via the **Cloudflare dashboard** (Workers & Pages → `10x-astro-starter` → Settings → rename to `dozelia`) — this is a true in-place rename: secrets, version history, and bindings carry over, and the `*.workers.dev` route updates automatically to `dozelia.<subdomain>.workers.dev`. This is the recommended path over the CLI, since changing `wrangler.jsonc`'s `name` and redeploying creates a **separate new Worker** rather than renaming the existing one.
- [ ] `[AGENT]` After the dashboard rename, `wrangler.jsonc`'s `name` field (updated in Phase 2) must match, or Cloudflare will flag config drift on the next `wrangler deploy`.
- [ ] `[VERIFY]` `npx wrangler deployments list` still shows the full deployment history (confirms it was a true rename, not a fresh Worker with lost history).
- [ ] **Fallback, only if dashboard rename isn't available for some reason**: deploy fresh under the new name (`wrangler versions upload` + `wrangler versions deploy`), re-set both secrets (`wrangler secret put SUPABASE_URL`/`SUPABASE_KEY` — secrets do **not** carry over to a genuinely new Worker), verify, then delete the old `10x-astro-starter` Worker from the dashboard once confirmed working.

## Phase 4 — GitHub org + repo rename

- [ ] `[HUMAN]` Rename the org/account first: GitHub → Settings → Account (or Organization settings) → change username/org name from `Vazumo` to `Dozelia`. GitHub warns about this affecting anything hardcoded to the old name (e.g. other people's forks, external links) — low risk here since this is a brand-new account/org.
- [ ] `[HUMAN]` Rename the repo: Settings → repository name → `vazumo` → `dozelia`. GitHub auto-creates redirects from both the old org and old repo name.
- [ ] `[AGENT]` `git remote set-url origin https://github.com/Dozelia/dozelia.git` locally to point at the renamed repo directly (the redirect works, but explicit is better than relying on it).
- [ ] `[VERIFY]` `git push` still works against the new remote URL.
- [ ] `[HUMAN]` If `gh` CLI auth or any other local tool has the old org name cached/configured, re-check `gh repo view` resolves correctly against the new path.

## Phase 5 — Supabase project rename + redirect URL check

- [ ] `[HUMAN]` Rename the Supabase project (Settings → General → Project name) — cosmetic only, the project ref/URL (`cwbpfajnfkkxzibnbcwr.supabase.co`) doesn't change and doesn't need to.
- [ ] `[VERIFY]` Check Authentication → URL Configuration → **Site URL** and **Additional Redirect URLs** — if either references the old `10x-astro-starter.lukasz-golojuch-a55.workers.dev` URL, update to the new `dozelia.*` URL from Phase 3 (and later, the custom domain once wired). If they're still on localhost defaults, no change needed yet.

## Phase 6 — Foundation docs

Update every file the earlier grep found referencing "Vazumo" (all are living docs, safe to edit — unlike the bootstrap verification log):

- [x] `[AGENT]` `CLAUDE.md` — project description updated.
- [x] `[AGENT]` `context/foundation/prd.md` — frontmatter `project` updated.
- [x] `[AGENT]` `context/foundation/tech-stack.md` — frontmatter `project_name` and prose updated.
- [x] `[AGENT]` `context/foundation/infrastructure.md` — frontmatter `project` and the Pre-Mortem narrative's product-name mention updated.
- [x] `[AGENT]` `context/foundation/shape-notes.md` — frontmatter updated; the original naming-rationale paragraph (lines 219–222) left intact as history, with a dated correction note appended explaining `vazumo.com` turned out to be registered despite the earlier heuristic check.
- [x] `[AGENT]` `context/deployment/deploy-plan.md` — frontmatter `project` and title updated, correction note added; `production_url`/`worker_name`/`live_version`/GitHub URL deliberately left as-is (still accurate until Phase 3/4 execute).
- [x] `[AGENT]` `context/changes/deployment/deployment-plan.md` — title updated with a pointer to this rebrand; historical GitHub URL references left untouched.
- [x] `[VERIFY]` `npm run lint` clean; repo-wide grep confirms every remaining "Vazumo" mention is intentional (historical records or not-yet-executed Phase 3/4 references). Committed as `9e96284`.

## Phase 7 — Re-verify end to end

- [ ] `[VERIFY]` `npm run build`, `npm run lint`, `npx astro check` all still pass after the codebase edits.
- [ ] `[VERIFY]` `BASE_URL=<new-dozelia-worker-url> npm run smoke` — full 8-step suite against the renamed Worker.
- [ ] `[VERIFY]` Manually load the homepage, confirm the page title and visible text say "Dozelia", not "10x Astro Starter".

## Out of scope for this pass

- Wiring the actual `dozelia.com`/`dozelia.pl` domains to the Worker as a custom domain (separate from registering them in Phase 0) — the deploy plan's original decision was `*.workers.dev` for MVP; revisit once the rebrand itself is stable.
- Visual branding (favicon, logo, color scheme) — `public/favicon.png` and `public/template.png` are still generic starter assets.
- Repository/org-wide README rewrite beyond the name swap.
