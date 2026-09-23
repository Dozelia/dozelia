---
starter_id: 10x-astro-starter
package_manager: npm
project_name: dozelia
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-workers
  ci_provider: github-actions
  ci_default_flow: manual-promotion
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: true
---

## Why this stack

Dozelia is a medium-scale web app with a 3-week after-hours MVP budget, so it
takes the recommended default for (web-app, js): the 10x Astro Starter (Astro +
Supabase + Cloudflare). It clears all four agent-friendly gates and ships auth,
a Postgres database, and edge deployment out of the box, which matches FR-001/
FR-002's account-and-login requirement without any extra wiring. Deployment
target is Cloudflare Workers — Cloudflare deprecated Pages for new projects
in April 2025, and `context/foundation/infrastructure.md` (2026-09-21) made
this correction after research; the `deployment_target` hint above is
updated to match. CI runs on
GitHub Actions with manual promotion after merge, since the project wants a
deliberate release step rather than auto-deploy. One gap to plan around: the
edge runtime constrains long-running background work, so the dose reminder
(FR-005, nice-to-have) should be implemented as a lightweight scheduled
trigger (Cloudflare Cron Triggers or Supabase pg_cron) rather than a
long-running worker process.
