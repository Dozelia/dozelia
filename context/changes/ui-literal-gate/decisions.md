# Decisions — ui-literal-gate (S-26)

Unattended run: every question a skill would have asked was auto-answered with its recommended option (or, with none labelled, by least risk / smallest scope / existing repo pattern).

## Auto-answered questions

- plan — Complexity assessment? → LOW, 0 substantive user questions — the roadmap entry, the task constraints and the S-21…S-25 FOLLOW-UPs settle every decision; the scan engine already exists, this widens its file set.
- plan — `src/components/ui/LibBadge.astro` holds the only 4 findings (`bg-blue-900/50`, `text-blue-200`, `bg-purple-500/30`, `text-purple-200`). Allow-list, swap to tokens, or delete? → swap to existing tokens (`bg-secondary text-secondary-foreground` for the outer badge, `bg-accent text-accent-foreground` for the version pill) — it renders plain text labels, not a logo or design asset, so no literal is legitimate; the task says to replace literals with existing tokens; deletion of the (unused) file is out of the stated options and recorded as FOLLOW-UP.
- plan — Is any literal colour legitimate (roadmap Unknown)? → none found: the before scan over all 29 files flags only LibBadge, which is not a logo. The allow-list ships empty but with its reason field and rot checks in place.
- plan — Where do the allow-list and the file walk live? → the allow-list (`{ file, match, reason }` entries) and the `src/` walk in `src/lib/color-scan.repo.test.ts` (repo-level test infrastructure, as today); a pure `partitionByAllowList` helper in `src/lib/color-scan.ts`, unit-tested in `color-scan.test.ts` so the allow-list logic is proven even while the list is empty.
- plan — Widen the `--warning`-as-text-colour guard from the dashboard files to every scanned file? → yes — before count over all 29 files is 0 (task: prefer widening if 0).
- plan — Keep the "every imported `@/components/ui/*` is scanned" check? → keep, generalised: every ui component imported by any scanned file must be in the walked set (guards the walk itself); plus a check that the 8 former `DASHBOARD_FILES` and every `src/components/ui/*.tsx|astro` are in the walked set.
- plan — Drop `bg-cosmic` from `LEGACY_LITERAL_COLOR_UTILITIES` after deleting the utility? → keep the entry — `color-scan.test.ts:52-55` uses it ("flags the legacy literal utilities"), the task requires those unit tests to keep passing, and it still blocks a reintroduction of the class name.
- plan — `.design-sync/conventions.md` update? → no change — it never claims the gate is dashboard-only and never mentions `bg-cosmic`; nothing in it becomes untrue.
- plan — CLAUDE.md edit target? → the `UI colours` bullet at `CLAUDE.md:51` (outside the `10x-cli` markers at 65–108); `AGENTS.md` is a symlink to it, so one edit covers both.
- plan — Phase breakdown? → approve the 3 phases (cleanup → widen gate → docs and after count).

## Before count (planning run, 2026-10-11, scan over every `.astro`/`.tsx` under `src/`, before any cleanup)

Method: `findHardCodedColors` from `src/lib/color-scan.ts` (HEAD `9c7ae70`) run over a recursive walk of `src/` filtered to `.astro`/`.tsx` — 29 files.

| File                               | Findings | Matches                                                                                  |
| ---------------------------------- | -------- | ---------------------------------------------------------------------------------------- |
| `src/components/ui/LibBadge.astro` | 4        | `:10 bg-blue-900/50`, `:10 text-blue-200`, `:12 bg-purple-500/30`, `:12 text-purple-200` |
| every other file (28)              | 0        | —                                                                                        |
| **Total**                          | **4**    |                                                                                          |

Warning-as-text guard (the 4 patterns in `color-scan.repo.test.ts`) over the same 29 files: **0**.

`bg-cosmic` usage search (`grep -rn cosmic` excluding `node_modules`, `.git`, `dist`, `context/archive`): only `src/styles/global.css:139` (the definition), `src/lib/color-scan.ts:13` (legacy list) and `src/lib/color-scan.test.ts:53,54,91` (unit-test fixtures). No page or component uses it.

`LibBadge` usage search (`grep -rn LibBadge src`): no importer — scaffold leftover from the initial commit.

## Allow-list

(empty — no legitimate literal found; see above)

## FOLLOW-UP

- FOLLOW-UP: `src/components/ui/LibBadge.astro` is imported nowhere (scaffold leftover, `a03caab`); deleting it is a separate cleanup.
- FOLLOW-UP: the copy gate flags English words inside Tailwind class names (from S-25) — not touched here.
- FOLLOW-UP: the scan covers `.astro`/`.tsx` only; class strings in plain `.ts` (none today besides `color-scan.ts` itself) and `src/styles/global.css` are not scanned.
- FOLLOW-UP: re-run `/design-sync` (needs interactive `/design-login`) — still open from S-23.

## Plan review (10x-plan-review, 2026-10-11) — auto-triaged

- plan-review — F1 per-file before/after counts only recorded as "28 other files" → Fix in plan — expand to one row per file for before and after (Phase 1, 3, Progress 1.1/3.3).
- plan-review — F2 allow-list entry covers every identical match in a file, so an exception could silently grow → Fix in plan — added `count` to entries; mismatch fails (safer option; keeps gate strict without blocking legit exceptions).
- plan-review — F3 `bg-cosmic` proof grep limited to 4 dirs, ignores dynamic class names → Fix in plan — whole-repo grep with an allowed-hit list plus dynamic-construction grep.
- plan-review — F4 walk could silently scan nothing (loose gate) → Fix in plan — walk guard now asserts files in pages/, layouts/, components/ as well.
- plan-review — F5 false-positive escape hatch undocumented → Fix in plan — allow-list comment states exceptions go through entries with reason+count, never gate edits; reason min 10 chars; negative controls revert via `git checkout -- <file>` only.
- plan-review — Dismissed/OK: no new tokens (secondary/accent exist, light+dark, distinct hues); no wording/layout change; unit tests of findHardCodedColors untouched; `npm test` runs in CI (`ci.yml`); walk-based discovery; no contract-surfaces.md in repo.

## Per-file before / after count (S-26 implement run, 2026-10-11)

Method: `findHardCodedColors` over each of the 29 `.astro`/`.tsx` files under `src/`; before = `git show HEAD:<path>` (HEAD `9c7ae70`), after = working tree. Scan script kept outside the repo.

## After count

| File                                           | Before | After |
| ---------------------------------------------- | ------ | ----- |
| `src/components/auth/FormField.tsx`            | 0      | 0     |
| `src/components/auth/PasswordToggle.tsx`       | 0      | 0     |
| `src/components/auth/ServerError.tsx`          | 0      | 0     |
| `src/components/auth/SignInForm.tsx`           | 0      | 0     |
| `src/components/auth/SignUpForm.tsx`           | 0      | 0     |
| `src/components/auth/SubmitButton.tsx`         | 0      | 0     |
| `src/components/Banner.astro`                  | 0      | 0     |
| `src/components/DoseLogForm.astro`             | 0      | 0     |
| `src/components/profile/DeleteAccountForm.tsx` | 0      | 0     |
| `src/components/profile/FieldError.tsx`        | 0      | 0     |
| `src/components/profile/FormMessage.tsx`       | 0      | 0     |
| `src/components/profile/ProfileField.tsx`      | 0      | 0     |
| `src/components/profile/ProfileForm.tsx`       | 0      | 0     |
| `src/components/Topbar.astro`                  | 0      | 0     |
| `src/components/ui/alert.tsx`                  | 0      | 0     |
| `src/components/ui/button.tsx`                 | 0      | 0     |
| `src/components/ui/card.tsx`                   | 0      | 0     |
| `src/components/ui/checkbox.tsx`               | 0      | 0     |
| `src/components/ui/input.tsx`                  | 0      | 0     |
| `src/components/ui/LibBadge.astro`             | 4      | 0     |
| `src/components/Welcome.astro`                 | 0      | 0     |
| `src/layouts/Layout.astro`                     | 0      | 0     |
| `src/pages/auth/confirm-email.astro`           | 0      | 0     |
| `src/pages/auth/signin.astro`                  | 0      | 0     |
| `src/pages/auth/signup.astro`                  | 0      | 0     |
| `src/pages/dashboard.astro`                    | 0      | 0     |
| `src/pages/index.astro`                        | 0      | 0     |
| `src/pages/profile.astro`                      | 0      | 0     |
| `src/pages/taper.astro`                        | 0      | 0     |
| **Total (29 files)**                           | **4**  | **0** |

Allow-list: empty (`COLOR_ALLOW_LIST` in `src/lib/color-scan.repo.test.ts`). Warning-as-text guard over all 29 files: 0 hits. `.design-sync/conventions.md` needed no change.

## Evidence

- `bg-cosmic` proof: `grep -rn cosmic .` excluding `node_modules`, `.git`, `dist`, `context`, `.astro`, `.wrangler` returned only `src/styles/global.css:139` (definition, now deleted), `src/lib/color-scan.ts:13` (legacy list, kept) and `src/lib/color-scan.test.ts:53,54,91` (fixtures). Dynamic-construction grep (`` `bg-${ `` / `"bg-" +` / `'bg-' +`) in `src`: no hits. After deletion `grep -rn cosmic src` hits only the two `color-scan` files.
- LibBadge swap: `bg-blue-900/50`→`bg-secondary`, `text-blue-200`→`text-secondary-foreground`, `bg-purple-500/30`→`bg-accent`, `text-purple-200`→`text-accent-foreground`; nothing else changed.
- Negative controls (each appended a temporary line, ran `npm test`, reverted with `git checkout -- <file>`; every one failed 1 test, then tree back to green, 198 passed):
  - page `src/pages/taper.astro` (not in the old dashboard set): `bg-red-500` → `src/pages/taper.astro:183 bg-red-500`; `text-warning` → `src/pages/taper.astro:183 text-warning` (warning guard).
  - layout `src/layouts/Layout.astro`: `bg-white` → `Layout.astro:62 bg-white`; `text-warning` → `Layout.astro:62 text-warning`.
  - component `src/components/Topbar.astro`: `bg-[#fff]` → `Topbar.astro:51 bg-[#fff]`; `text-warning` → `Topbar.astro:51 text-warning`.
  - NEW file `src/components/ZzTemp.astro` with `bg-red-500` → `ZzTemp.astro:1 bg-red-500`; NEW directory+file `src/zz/New.tsx` with `text-white` → `src/zz/New.tsx:1 text-white` (files removed afterwards).
  - allow-list rot: temporary entry for `src/pages/taper.astro bg-red-500` with no finding → "keeps every allow-list entry justified, current and exact" failed (unused entry listed); under-counted entry (count 1 vs 2 real) → "finds no hard-coded colour outside the allow-list" failed with both occurrences; entry with 5-char reason for a missing file → failed on the reason (and file-exists) check.
- Gates on the final tree: `npm test` 198 passed; `npm run build` complete; `npx eslint src` clean; `npx astro check` 0 errors, 0 warnings, 1 hint (pre-existing).
- `grep -rn DASHBOARD_FILES src` → nothing (the walk guard list is named `KNOWN_SCREEN_FILES`).

## Auto-answered questions (implement run)

- implement — Phase execution mode? → implement in this context (autonomous run, small slice; subagent hand-off adds nothing).
- implement — Manual verification gates and commit messages? → none required by the plan (all manual rows "None"); commit messages approved as proposed (Recommended).
- implement — Roadmap flip: `roadmap.md` already had uncommitted edits (status `planning`) → set S-26 to `in-progress` in the table and body; commit it together with Phase 1 since the pre-existing edit is this slice's own status flip.

## NEEDS HUMAN CHECK

- None. LibBadge is rendered by no page; no browser-only items.

## Implementation review (10x-impl-review)

- impl-review — Triage of F1 (symlinked dirs skipped) and F2 (case-sensitive extension), both OBSERVATION → SKIPPED — neither class appears in lessons.md or another slice's review; no CRITICAL or WARNING findings, no code change.
- impl-review — Proceed option → "Done" (report saved) — autonomous run, nothing to triage interactively.
- Review independently re-ran negative controls (new .astro and .tsx files), all failed with file:line and were reverted; lint, astro check, test (198), build green.
