---
bootstrapped_at: 2026-09-15T20:22:03Z
starter_id: 10x-astro-starter
starter_name: 10x Astro Starter (Astro + Supabase + Cloudflare)
project_name: vazumo
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
audit_command: npm audit --json
---

## Hand-off

```yaml
starter_id: 10x-astro-starter
package_manager: npm
project_name: vazumo
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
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
```

**Why this stack** (verbatim from the hand-off body):

Vazumo is a medium-scale web app with a 3-week after-hours MVP budget, so it
takes the recommended default for (web-app, js): the 10x Astro Starter (Astro +
Supabase + Cloudflare). It clears all four agent-friendly gates and ships auth,
a Postgres database, and edge deployment out of the box, which matches FR-001/
FR-002's account-and-login requirement without any extra wiring. Deployment
defaults to Cloudflare Pages per the starter's own preference. CI runs on
GitHub Actions with manual promotion after merge, since the project wants a
deliberate release step rather than auto-deploy. One gap to plan around: the
edge runtime constrains long-running background work, so the dose reminder
(FR-005, nice-to-have) should be implemented as a lightweight scheduled
trigger (Cloudflare Cron Triggers or Supabase pg_cron) rather than a
long-running worker process.

## Pre-scaffold verification

| Signal             | Value                                         | Severity | Notes                              |
| ------------------ | ---------------------------------------------- | -------- | ----------------------------------- |
| npm package        | not run                                        | n/a      | `cmd_template` starts with `git clone`; no npm package to resolve |
| GitHub repo        | przeprogramowani/10x-astro-starter last pushed 2026-09-12T21:16:08Z | fresh | from card `docs_url`, via GitHub REST API (`gh` CLI unavailable in this environment) |

## Scaffold log

**Resolved invocation**: `git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install`
**Strategy**: git-clone
**Exit code**: 0
**Files moved**: 22
**Conflicts (.scaffold siblings)**: none
**.gitignore handling**: moved silently (cwd had no pre-existing `.gitignore`)
**.bootstrap-scaffold cleanup**: deleted (including cloned `.git/`, removed before move-up)

## Post-scaffold audit

**Tool**: npm audit --json
**Summary**: 0 CRITICAL, 0 HIGH, 0 MODERATE, 0 LOW
**Direct vs transitive**: not distinguished — 0 findings overall, no breakdown needed

Clean tree. 804 packages installed, 805 audited, 0 vulnerabilities.

## Hints recorded but not acted on

| Hint                       | Value                              |
| -------------------------- | ----------------------------------- |
| bootstrapper_confidence    | first-class                         |
| quality_override           | false                                |
| path_taken                 | standard                             |
| self_check_answers         | null                                 |
| team_size                  | solo                                 |
| deployment_target          | cloudflare-pages                     |
| ci_provider                | github-actions                       |
| ci_default_flow            | manual-promotion                     |
| has_auth                   | true                                 |
| has_payments               | false                                |
| has_realtime               | false                                |
| has_ai                     | false                                |
| has_background_jobs        | true                                 |

## Next steps

Next: a future skill will set up agent context (CLAUDE.md, AGENTS.md). For now, your project is scaffolded and verified — happy hacking.

Useful manual steps in the meantime:
- `git init` (if you have not already) to start your own repo history.
- Review any `.scaffold` siblings the conflict policy created and decide which version of each file to keep (none were created this run).
- Address audit findings per your project's risk tolerance — the full breakdown is in this log (clean tree this run).
- Configure Supabase project credentials in `.env` (copy from `.env.example`) before running the app locally.
