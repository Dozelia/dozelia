# A Scan Over Every Screen Fails the Build on Hard-Coded Colours (S-26) Implementation Plan

## Overview

Widen the dashboard-scoped colour gate from S-21 to every `.astro` and `.tsx` file under `src/`, discovered by walking the tree, so `npm test` (a CI step) fails when any page, layout or component gains a hard-coded colour. Clean the last literals first, delete the unused `bg-cosmic` utility, and give the gate an explicit allow-list whose entries need a reason and cannot rot.

## Current State Analysis

- `src/lib/color-scan.ts` exports `findHardCodedColors(source)` (palette classes, `white`/`black`, arbitrary colour values, literal colours in `<style>`/`style` regions, legacy utilities `LEGACY_LITERAL_COLOR_UTILITIES = ["bg-cosmic"]`). Unit-tested in `src/lib/color-scan.test.ts` (16 cases).
- `src/lib/color-scan.repo.test.ts` scans a hand-maintained `DASHBOARD_FILES` list (8 files) with four tests: files exist, no findings, every imported `@/components/ui/*` is listed, `warning` never used as text colour/tint.
- Before count (recorded in `decisions.md`): 29 `.astro`/`.tsx` files under `src/`; 4 findings, all in `src/components/ui/LibBadge.astro:10,12`; 0 warning-guard hits. The recorded table lumps 28 clean files into one row; Phase 1 expands it to one row per file. `LibBadge` has no importer.
- `src/styles/global.css:139-141` defines `@utility bg-cosmic` with hex stops; no page or component uses it any more (S-23…S-25 removed every use).
- `npm test` = `vitest run`, included by `vitest.config.ts` (`src/**/*.test.ts`) and run in CI (`.github/workflows/ci.yml:21`).
- `CLAUDE.md:51` (outside the `10x-cli` markers at 65–108; `AGENTS.md` is a symlink) says the gate covers "the dashboard".

## Desired End State

- `color-scan.repo.test.ts` scans every `.astro`/`.tsx` under `src/` found by a recursive walk; no hard-coded list remains.
- Findings outside the allow-list: 0. The allow-list exists (empty today), each entry carries `file`, `match`, `count`, `reason`; a test fails if an entry's file is gone, its match appears a different number of times than `count` (fewer = rotted, more = a new literal hiding behind an old exception), or its reason is blank / shorter than 10 characters.
- The warning-as-text guard runs over the same walked set.
- `bg-cosmic` is gone from `global.css`; the legacy list entry stays.
- `CLAUDE.md` says the gate covers every screen and component.
- Verify: `npm test` green; adding `bg-red-500` to any `src/**/*.astro|tsx` makes it red.

### Key Discoveries:

- Only offender: `src/components/ui/LibBadge.astro:10` and `:12` — text-label badge, not a logo, unused.
- Legacy-list fixtures: `src/lib/color-scan.test.ts:52-55` asserts `bg-cosmic` is in `LEGACY_LITERAL_COLOR_UTILITIES`, so the entry must stay for those tests to keep passing.
- Existing token pairs to use (`context/design/ui-redesign/tokens.md:18-23`): `secondary`/`secondary-foreground`, `accent`/`accent-foreground`.
- Lesson "Merge shared variant classes with overrides through cn()" does not apply (LibBadge has plain static class strings).

## What We're NOT Doing

- No new colour tokens, wording or layout changes beyond the LibBadge colour swap.
- Not deleting `LibBadge.astro` (FOLLOW-UP), not scanning `.ts` or `.css` files, not touching the copy-scan false positives, not re-running `/design-sync`, no site header.
- Not removing `bg-cosmic` from `LEGACY_LITERAL_COLOR_UTILITIES`.
- No database, server or Supabase work; no dev server needed.
- No change to `.design-sync/conventions.md` (nothing in it becomes untrue).

## Implementation Approach

Clean first, then widen — the roadmap risk says the gate must widen only after every screen is clean. Phase 1 removes the 4 literals and the dead utility; Phase 2 replaces the file list with a walk plus allow-list; Phase 3 updates the rule text and records the after count.

## Phase 1: Clean the last literals and delete `bg-cosmic`

### Overview

Bring the whole of `src/` to zero findings and remove the unused hex gradient utility.

### Changes Required:

#### 1. LibBadge colour swap

**File**: `src/components/ui/LibBadge.astro`

**Intent**: Replace the four palette classes with existing token classes so the badge carries no literal colour; keep every other class, the markup and the text unchanged.

**Contract**: line 10 `bg-blue-900/50 … text-blue-200` → `bg-secondary … text-secondary-foreground`; line 12 `bg-purple-500/30 … text-purple-200` → `bg-accent … text-accent-foreground`.

#### 2. Delete the `bg-cosmic` utility

**File**: `src/styles/global.css`

**Intent**: Remove the `@utility bg-cosmic { … }` block (lines 139-141); prove first with `grep -rn "bg-cosmic" src --include='*.astro' --include='*.tsx'` (and a repo-wide search excluding `context/archive`) that no view uses it, and record the search output in `decisions.md`. The search covers the whole repo excluding `node_modules`, `.git`, `dist`, `context/archive`; the only allowed hits are the definition being deleted, `src/lib/color-scan.ts` and `src/lib/color-scan.test.ts`. Dynamically built class names (`bg-${x}`) cannot be proven absent by grep: also grep for `` `bg-${ `` / `"bg-" +` in `src` and note the result.

**Contract**: `global.css` no longer contains `cosmic`; `LEGACY_LITERAL_COLOR_UTILITIES` in `color-scan.ts` is unchanged.

### Success Criteria:

#### Automated Verification:

- One-off scan of every `.astro`/`.tsx` under `src/` with `findHardCodedColors` reports 0 findings (command and per-file output, one row per file, recorded in `decisions.md` as the after count; the before table is expanded to one row per file the same way, using `git stash`-free means: run the scan against `git show HEAD:<path>` for each file)
- `grep -rn cosmic src` returns hits only in `src/lib/color-scan.ts` and `src/lib/color-scan.test.ts`; `global.css` has none
- `npm test` passes
- `npm run build` passes
- `npx eslint src` passes

#### Manual Verification:

- None (LibBadge is rendered by no page; nothing visible changes)

---

## Phase 2: Widen the gate to every screen with a rot-proof allow-list

### Overview

Replace `DASHBOARD_FILES` with a recursive walk of `src/`, add the allow-list, and run every existing check over the walked set.

### Changes Required:

#### 1. Allow-list helper

**File**: `src/lib/color-scan.ts`

**Intent**: Add a pure helper that splits per-file findings into those covered by the allow-list and those not, and reports allow-list entries that matched nothing, so the repo test can fail on both.

**Contract**: `export interface ColorAllowEntry { file: string; match: string; count: number; reason: string }`; `export function partitionByAllowList(findings: { file: string; line: number; match: string }[], allow: readonly ColorAllowEntry[]): { blocked: …[]; unusedEntries: ColorAllowEntry[] }`. An entry covers findings in its `file` whose `match` is equal only when their number equals `count`; if the actual number differs, the findings stay in `blocked` (excess) or the entry is reported in `unusedEntries` (none/fewer), so an exception cannot silently grow. `findHardCodedColors` is unchanged.

#### 2. Unit tests for the helper

**File**: `src/lib/color-scan.test.ts`

**Intent**: Prove the allow-list logic with synthetic entries (covered finding is not blocked; same match in another file is blocked; entry with no matching finding is reported unused; count lower than actual occurrences leaves the finding blocked; count higher than actual is reported unused). Existing 16 tests stay untouched.

**Contract**: new `describe("partitionByAllowList", …)` block only.

#### 3. Repo-wide gate

**File**: `src/lib/color-scan.repo.test.ts`

**Intent**: Discover files by walking `src/` recursively (`.astro`, `.tsx`, sorted, repo-relative POSIX paths) instead of `DASHBOARD_FILES`; define `COLOR_ALLOW_LIST: readonly ColorAllowEntry[] = []` with a comment that each entry needs a reason (a false positive, e.g. a brand-mandated logo colour, goes here with `count`, never a gate edit or a skipped test) and a matching line in `decisions.md`; rename the suite to cover every screen.

**Contract**: tests in the suite:

- the walk finds the 8 former dashboard files, at least one file in each of `src/pages/`, `src/layouts/`, `src/components/`, every file in `src/components/ui/`, and every `@/components/ui/*` imported by any walked file (guards the walk itself so a path bug cannot make the gate scan nothing; replaces "scans files that exist" and the import check);
- no finding outside the allow-list (message lists `file:line match`);
- every allow-list entry has a non-blank reason, its file exists, and its `count` matches the real number of findings (`unusedEntries` empty);
- `warning` is never a text colour or tint — the existing four patterns, run over the walked set.

`DASHBOARD_FILES` export is removed (nothing else imports it — confirm with grep).

### Success Criteria:

#### Automated Verification:

- `npm test` passes, including all pre-existing `findHardCodedColors` unit tests
- Negative control: adding `<div class="bg-red-500"></div>` to a page outside the old dashboard set (e.g. `src/pages/taper.astro`) makes `npm test` fail naming that file; reverting restores green (output recorded in `decisions.md`)
- Negative control: adding a temporary allow-list entry for a file/match that has no finding makes the rot test fail; reverting restores green (output recorded in `decisions.md`)
- Negative control: a temporary allow-list entry with `count` lower than the real occurrences still fails the gate; reverting restores green (output recorded in `decisions.md`). Revert each control with `git checkout -- <that file>` on the touched file only
- `grep -rn DASHBOARD_FILES src` returns nothing
- `npx eslint src` passes; `npx astro check` passes

#### Manual Verification:

- None

---

## Phase 3: Rule text and after count

### Overview

Make the written rule match the gate and close the counts.

### Changes Required:

#### 1. CLAUDE.md UI rule

**File**: `CLAUDE.md` (line 51, outside the `10x-cli` markers; `AGENTS.md` is a symlink)

**Intent**: Change the last sentence of the `UI colours` bullet from "enforces this for the dashboard" to say it enforces this for every `.astro`/`.tsx` under `src/`, and that an exception needs an allow-list entry with a reason.

**Contract**: only that sentence changes; the `10x-cli` block (lines 65-108) is untouched.

#### 2. Counts and decisions

**File**: `context/changes/ui-literal-gate/decisions.md`

**Intent**: Record the after count per file (0 everywhere, allow-list empty), the `bg-cosmic` search proof, the negative-control outputs, and confirm `.design-sync/conventions.md` needed no change.

**Contract**: sections `## After count` (one row per file, same 29 files as the before table, with a total row) and `## Evidence`.

### Success Criteria:

#### Automated Verification:

- `git diff --stat` shows `CLAUDE.md` changed only at the `UI colours` bullet and no change inside the `10x-cli` markers
- `npm test`, `npm run build`, `npx eslint src` and `npx astro check` all pass on the final tree
- `decisions.md` contains before and after counts for every one of the 29 files (before 4 in LibBadge and 0 elsewhere, after 0 everywhere)

#### Manual Verification:

- None

---

## Testing Strategy

### Unit Tests:

- `partitionByAllowList`: covered, blocked-in-other-file, unused-entry cases.
- Existing `findHardCodedColors` cases unchanged.

### Integration Tests:

- `color-scan.repo.test.ts` over the real tree, plus the two negative controls in Phase 2.

### Manual Testing Steps:

- None required: the only visual change is in a component no page renders.

## Performance Considerations

29 small files read once per test run; negligible.

## Migration Notes

None.

## References

- Roadmap: `context/foundation/roadmap.md` S-26
- Prior gate: `context/archive/2026-10-11-dashboard-token-contract/` (S-21), FOLLOW-UPs in S-23…S-25 `decisions.md`
- Design: `context/design/ui-redesign/README.md`, `tokens.md`
- Decisions and before count: `context/changes/ui-literal-gate/decisions.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Clean the last literals and delete `bg-cosmic`

#### Automated

- [x] 1.1 One-off scan of every `.astro`/`.tsx` under `src/` reports 0 findings, per-file before and after rows recorded in decisions.md — ecd549c
- [x] 1.2 `grep -rn cosmic src` hits only the two `color-scan` files, none in `global.css` — ecd549c
- [x] 1.3 `npm test` passes — ecd549c
- [x] 1.4 `npm run build` passes — ecd549c
- [x] 1.5 `npx eslint src` passes — ecd549c

### Phase 2: Widen the gate to every screen with a rot-proof allow-list

#### Automated

- [x] 2.1 `npm test` passes, including all pre-existing `findHardCodedColors` unit tests — ecd549c
- [x] 2.2 Negative control: a palette class in a non-dashboard page fails `npm test`; revert restores green — ecd549c
- [x] 2.3 Negative controls: a stale allow-list entry and an under-counted entry fail the gate; revert restores green — ecd549c
- [x] 2.4 `grep -rn DASHBOARD_FILES src` returns nothing — ecd549c
- [x] 2.5 `npx eslint src` and `npx astro check` pass — ecd549c

### Phase 3: Rule text and after count

#### Automated

- [x] 3.1 `CLAUDE.md` changed only at the `UI colours` bullet, nothing inside the `10x-cli` markers — ecd549c
- [x] 3.2 `npm test`, `npm run build`, `npx eslint src` and `npx astro check` pass on the final tree — ecd549c
- [x] 3.3 decisions.md contains before and after counts for all 29 files — ecd549c
