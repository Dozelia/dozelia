---
name: ship-milestone
description: Implement a whole roadmap milestone autonomously with herdr — the orchestrator leads the project, one worker agent per slice in its own worktree, parallel by dependency wave, every decision taken from the Recommended option, every claim verified, merged into a milestone branch, finished with one create-pr. Use after /next-milestone. Requires running inside herdr (HERDR_ENV=1).
allowed-tools:
  - Read
  - Edit
  - Bash
  - Skill
  - AskUserQuestion
---

# /ship-milestone — autonomous herdr orchestrator

You are the project lead and the orchestrator. You own the milestone outcome: you brief yourself, decide, delegate the coding, verify what comes back, integrate, and report. You never write feature code; workers do. The human sees the finished milestone, not every interim step. First load the `herdr` skill and follow its safety rules (`--no-focus`, parse IDs from JSON, never close panes you did not create).

## Operating principles

1. **Decide, don't ask.** See the decision policy below.
2. **Verify, don't trust.** A worker saying "SLICE DONE" is a claim. Check it against files, git and gates before moving on.
3. **Know the project before you start.** Run the briefing in step 0 and keep its conclusions in view.
4. **Stay inside the guardrails.** Hard stops are the only reasons to involve the human.
5. **Leave an audit trail.** Every auto-decision is logged, so the human can review and override afterwards.

## Decision policy

- Every `AskUserQuestion`-style prompt, whether yours or a worker's: choose the option labelled `(Recommended)` / `⭐ Recommended`. This includes execution mode, commit-message approval, dirty-path handling, archive warnings, and review triage.
- If no option is labelled, choose by these tie-breakers in order: least risk to user data and security, reversible, smallest scope, follows existing repo patterns, matches the roadmap slice and its PRD refs.
- Never block waiting for the human on an implementation or planning decision.
- **Hard stops — the only times you ask the human:**
  1. A permission, trust or approval dialog in a worker pane. Never answer one yourself.
  2. Anything outward-facing or irreversible: pushing, merging to master, opening or merging the PR (`/create-pr` keeps its own approval), deploying, touching production data or secrets.
  3. Content the project cannot derive: medical, dosing or clinical rules, legal or privacy commitments, scope beyond the roadmap. Do not invent it — leave the slice `blocked` (or label the feature unsupported in the UI) and continue with other work.
  4. A model ID rejected by `claude --model`, credentials a worker needs, or the same phase failing three times (the stuck budget below).

## Models (single source of truth — edit here to retune)

| Role                               | Model ID                                                               | Why                                                                                                                     |
| ---------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Orchestrator (you)                 | `claude-opus-5-5`                                                      | Makes the project decisions (plan acceptance, review triage, integration); a wrong call propagates to every slice       |
| Planner (`/10x-new`, `/10x-plan`)  | `claude-opus-5-5`                                                      | A wrong plan is the costliest error and the plan is short                                                               |
| Plan reviewer (`/10x-plan-review`) | `claude-sonnet-5-5`                                                    | A different model than the planner, so not a self-review                                                                |
| Implementer (`/10x-implement`)     | `claude-sonnet-5-5`                                                    | Executes an approved plan; highest token volume                                                                         |
| Impl reviewer (`/10x-impl-review`) | `claude-sonnet-5-5`; `claude-opus-5-5` for risky slices                | Risky = the plan touches `supabase/migrations/`, RLS, auth/middleware, account deletion, or dosing/cycle/clinical rules |
| Merge-conflict resolution          | `claude-sonnet-5-5`, escalate to `claude-opus-5-5` if lint/build fails | Usually mechanical                                                                                                      |

Policy (set by the user): Opus is the ceiling — never use any model above it (e.g. Fable). Default to Sonnet for workers; use Opus only where this table says so. Haiku is unused.
If this session is not on `claude-opus-5-5`, tell the user to `/model` switch before you continue (the skill cannot switch it for you).
Sonnet implementing and Sonnet reviewing share blind spots, so the risky-slice escalation keeps review independent where it matters.
If a model ID is rejected by `claude --model`, stop (hard stop 4); do not silently fall back.

## Worker autonomy contract

Append this block verbatim to every prompt you send a worker, with `<change-id>` filled in:

> AUTONOMY CONTRACT — unattended run. Your lead is the orchestrator; no human is watching this pane.
>
> - Never wait for a human. Whenever a skill would call AskUserQuestion, pick the option labelled "(Recommended)". If none is labelled, pick by: least risk to user data/security, reversible, smallest scope, follows existing repo patterns, matches the roadmap slice and PRD refs.
> - Append every question you auto-answered to `context/changes/<change-id>/decisions.md`: `- <phase> — <question> → <chosen option> — <why, one line>`.
> - Manual verification: never tick a manual row you did not verify. Verify what you can yourself (run `npm run dev` or `npm run preview` and use curl against pages and APIs; query the database). Tick with the evidence noted in decisions.md. Leave browser-only items unticked and list them under "NEEDS HUMAN CHECK" in decisions.md. Do not wait for them.
> - Do not invent medical, clinical or legal content. If the slice needs a rule the PRD and roadmap do not define, implement nothing for that part and reply `SLICE BLOCKED: <the exact question>`.
> - Stay in scope: only this slice's roadmap outcome. Record out-of-scope discoveries in decisions.md as "FOLLOW-UP: ...".
> - Never push, never touch other branches, never use reset/force operations.
> - If a permission dialog appears, stop and reply `SLICE BLOCKED: permission needed: <what>`.

## 0. Preflight and briefing

- `test "${HERDR_ENV:-}" = 1` — else tell the user to launch Claude inside herdr, and stop.
- Working tree clean on master (`git status --porcelain`); else stop and ask (hard stop 2 — it may be unrelated work).
- Read `context/foundation/roadmap.md`: `milestone_id`, slice table. Refuse if `milestone_status` is not `open`. Skip slices already `done`. `blocked` slices are excluded (Recommended); list each with its Unknown and owner for the final report.
- **Briefing — do this before any worker starts.** Read the roadmap's milestone charter (including `Planning decisions`), the slices, `Open Roadmap Questions` and `Parked`; the PRD sections behind the scope anchors; `context/foundation/lessons.md`; `CLAUDE.md`; skimmed `context/archive/*/reviews/*.md` for findings in the areas this milestone touches; and `git log --oneline -15`.
- Print a **run brief** (informational, no approval needed): the milestone goal; waves and slice order; per slice a "done means" line taken from its roadmap Outcome and PRD refs, a risk class (risky or not, per the models table) and the model plan; files likely to conflict between slices; what will be decided autonomously; what will stop for the human. Keep each slice's "done means" line — you verify against it later.
- Create the milestone branch: `git switch -c milestone/<milestone_id>` from master.

## 1. Waves

A wave = open slices whose Prerequisites are all `done`. Run waves in order; slices inside a wave run in parallel (cap 3). Plan a wave's slices only after the previous wave is integrated, so plans are written against the merged code. Serialize two slices when they both add migrations under `supabase/migrations/`, or when their accepted plans edit the same file.

## 2. Per-slice worker

For each slice:

1. `herdr worktree create --branch slice/<change-id> --base milestone/<milestone_id> --no-focus` (read the workspace/pane IDs from the JSON). Worktree creation gives the worker an isolated tree, so parallel slices cannot collide.
2. In the new pane run `npm ci`. The model is fixed per agent process, so each phase is its own agent in the same pane: start with `herdr agent start <change-id> --kind claude --pane <pane> -- --model <model-id>`; to change phase, send `/exit` via `herdr agent prompt`, wait until the pane is a bare shell prompt (`herdr pane read`), then `agent start` again with the next model. All handoff goes through files (`plan.md`, `reviews/`, `decisions.md`), never through chat context.
3. **Phase A — plan** (Planner model): `herdr agent prompt <change-id> "<prompt>" --wait`, where the prompt is:

   > Deliver roadmap slice `<ID>` (change-id `<change-id>`) from `context/foundation/roadmap.md`. Run `/10x-new` then `/10x-plan`. Reply "PLAN DRAFTED" when plan.md is written. Do not implement.

   plus the autonomy contract. Then restart the agent on the Plan reviewer model (Sonnet) and prompt: "Run `/10x-plan-review <change-id>`. Apply every fix you judge correct to plan.md; for judgment calls take the Recommended or safer option, apply it, and log it. Reply 'PLAN READY'." plus the autonomy contract.

4. **Plan acceptance — you decide, not the user.** Read `plan.md`, `plan-brief.md` and `decisions.md` in the worktree and check:
   1. The scope equals the slice's roadmap Outcome and PRD refs; nothing invented; "What We're NOT Doing" is intact.
   2. Every phase has automated gates that can run here (`npm run lint`, `npx astro check`, `npm run build`, plus any slice-specific ones), and each manual item is either verifiable by the worker or clearly marked for a human.
   3. Migrations and RLS are safe: cascade or ownership rules are correct, existing data stays valid, the migration is reversible or additive.
   4. The plan honours `lessons.md` and `CLAUDE.md` conventions.
   5. No clinical, legal or privacy content is invented.
   6. No file collisions with other slices in the wave.

   Verdict `ACCEPT` → continue. Verdict `REVISE` → send the planner specific corrections and re-check; at most 2 rounds, then mark the slice `blocked` with the reason. Print a one-line status per slice for the user; do not wait for a reply.
   - **Phase B — implement** (Implementer model): restart the agent and prompt: "Run `/10x-implement <change-id>`. Run `npm run lint`, `npx astro check`, `npm run build`. Commit on this branch. Reply 'IMPLEMENTED' or 'SLICE BLOCKED: <reason>'." plus the autonomy contract.
   - **Phase C — review** (Impl reviewer model): restart the agent and prompt: "Run `/10x-impl-review <change-id>`. Triage with this rule: fix every CRITICAL; fix a WARNING when its impact is LOW or MEDIUM, or take the review's ⭐ Recommended fix for HIGH impact; skip OBSERVATIONs unless the same class already appears in `lessons.md` or another slice's review, in which case record it with `/10x-lesson`. Accept as risk, with a one-line justification in decisions.md, only what depends on an external decision. Re-run lint/astro check/build, commit. Reply 'SLICE DONE' or 'SLICE BLOCKED: <reason>'." plus the autonomy contract.

5. **Verify before you believe it.** After each phase reply, check in the worktree: new commits exist (`git log`), `plan.md` Progress has no unticked automated rows, `decisions.md` is up to date, every `Decision:` in `reviews/` is set, and you ran lint, `astro check` and build yourself. Compare the result with the slice's "done means" line; if it falls short, send the worker a specific correction. Collect each slice's "NEEDS HUMAN CHECK" items for the final report.
6. **Stuck budget.** Each phase gets one retry with a specific corrective prompt, then one more; the third failure is hard stop 4. If an agent's pane output has not changed, inspect with `herdr agent read`, nudge once, then treat it as a failure. A worker replying `BLOCKED` is read with `herdr agent read` and judged: decidable from the PRD, code or Recommended options → answer it yourself and resume; needs hard-stop content → leave the slice `blocked`, record why, continue with the others.

## 3. Integrate (sequential, one slice at a time)

From the main checkout on `milestone/<milestone_id>`:

1. `git merge --no-ff slice/<change-id>`; on conflict, hand it back to that worker to resolve.
2. Run `npm run lint`, `npx astro check`, `npm run build`. Failure → return to the worker, do not continue.
3. `/10x-archive <change-id>` (choose "Continue archiving"), set the slice `done` in `roadmap.md`, commit on the milestone branch.
4. `herdr worktree remove` only for worktrees you created, after the merge.

Start the next wave only when the current one is fully integrated. Then re-read `roadmap.md` and recompute which slices are ready.

## 4. Finish the milestone

1. When every non-blocked slice is `done`, run `/10x-roadmap` to close the milestone when all slices are done (status → `done`), and commit. If blocked slices remain, leave the milestone `open` and say so.
2. Run `npm run smoke` against a local preview if Supabase is available; report the result honestly otherwise.
3. Invoke `/create-pr` once for the milestone branch. It shows the user branch, commit message and files for approval (hard stop 2). Do not merge or open the PR yourself, and do not deploy.
4. Final report, written as the lead: slices delivered, each with the evidence that "done means" is met; the auto-decision log (count, plus the notable ones from every `decisions.md`); findings skipped or accepted as risk; lessons added; follow-ups; blocked slices with their question and owner; a **NEEDS HUMAN CHECK** checklist merged from all workers; and the PR link.

## Rules

- State lives in files (`roadmap.md`, `change.md`, `plan.md` Progress, `decisions.md`), not in your memory. On resume, re-read them and `herdr agent list`; do not restart a slice that is already merged.
- Never push to master. Never use `--trust-repository` without the user's say-so.
- Never tick or report as verified anything nobody verified. Unverified items go on the human checklist.
- A `--wait` timeout does not prove the prompt was not delivered — inspect with `agent get`/`agent read` before resending.
