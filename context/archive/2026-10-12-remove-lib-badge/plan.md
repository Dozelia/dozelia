# Remove the unused LibBadge component Implementation Plan

## Overview

Delete `src/components/ui/LibBadge.astro`, a scaffold leftover that no screen imports (roadmap S-33, PRD ref MS-02), so the app ships no dead UI component. Lint, unit tests (including the colour scan), type check and build must still pass.

## Current State Analysis

- `src/components/ui/LibBadge.astro` (13 lines, `label`/`version` props) was added in the initial scaffold (`a03caab`) and only token-swapped in S-26 (`ecd549c`).
- Nothing imports it: `grep -rn LibBadge` finds no hit under `src/`, `scripts/`, `supabase/` or any config.
- `src/lib/color-scan.repo.test.ts` discovers files by walking `src/` (`:26-34`), checks every file present in `src/components/ui/` by reading the directory (`:50-51`), and has an empty allow-list (`:13`). `KNOWN_SCREEN_FILES` (`:15-24`) does not list LibBadge. No test edit is needed.
- `.design-sync/NOTES.md:5` says "`LibBadge.astro` is Astro and is not importable." After deletion this sentence describes a missing file.
- Remaining mentions live in `context/archive/**` (immutable history) and the roadmap slice text.

## Desired End State

`src/components/ui/LibBadge.astro` no longer exists, `grep -rn LibBadge src .design-sync` returns nothing, and `npm run lint`, `npm test`, `npx astro check` and `npm run build` all pass. No page changes visibly, because no page rendered the component.

### Key Discoveries:

- `src/lib/color-scan.repo.test.ts:50-51` — ui-dir coverage check reads the directory at run time, so a deleted file simply drops out.
- `.design-sync/NOTES.md:5` — the only non-archive, non-roadmap reference by name.

## What We're NOT Doing

- Not editing anything under `context/archive/` (immutable).
- Not editing the roadmap slice wording (status flips are handled by the workflow skills).
- Not re-running `/design-sync` (LibBadge was never synced; the five synced components are unchanged).
- Not touching other components, the colour scan, its allow-list, or `KNOWN_SCREEN_FILES`.

## Implementation Approach

One phase: delete the file, drop the stale sentence from the design-sync note, then run the CI gates locally.

## Phase 1: Delete LibBadge and confirm the gates pass

### Overview

Remove the component and the one live note that names it, and prove nothing depended on it.

### Changes Required:

#### 1. Delete the component

**File**: `src/components/ui/LibBadge.astro`

**Intent**: Remove the unused scaffold component (`git rm`).

**Contract**: File-structure delta only; `src/components/ui/` keeps `alert.tsx`, `button.tsx`, `card.tsx`, `checkbox.tsx`, `input.tsx` and any other existing files.

#### 2. Drop the stale design-sync sentence

**File**: `.design-sync/NOTES.md`

**Intent**: Remove the sentence "`LibBadge.astro` is Astro and is not importable." from line 5 so the note does not describe a deleted file.

**Contract**: Line 5 keeps "Only the five shadcn React components are synced (alert, button, card, checkbox, input)."; every other line is byte-identical.

### Success Criteria:

#### Automated Verification:

- `src/components/ui/LibBadge.astro` does not exist and `grep -rn LibBadge src .design-sync scripts supabase` returns no hit
- Lint passes: `npm run lint`
- Unit tests pass, including the colour scan: `npm test`
- Type check passes: `npx astro check`
- Production build passes: `npm run build`

**Implementation Note**: No manual verification — the component was rendered by no page, so nothing visible changes.

---

## Testing Strategy

### Unit Tests:

- No new tests. The existing `src/lib/color-scan.repo.test.ts` walk and ui-dir checks must stay green after the file disappears.

### Manual Testing Steps:

- None (no page rendered the component).

## References

- Roadmap slice: `context/foundation/roadmap.md` S-33
- Origin of the follow-up: `context/archive/2026-10-11-ui-literal-gate/decisions.md:40`
- Colour gate: `src/lib/color-scan.repo.test.ts:13-58`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Delete LibBadge and confirm the gates pass

#### Automated

- [x] 1.1 `src/components/ui/LibBadge.astro` does not exist and `grep -rn LibBadge src .design-sync scripts supabase` returns no hit — 87f3f68
- [x] 1.2 Lint passes: `npm run lint` — 87f3f68
- [x] 1.3 Unit tests pass, including the colour scan: `npm test` — 87f3f68
- [x] 1.4 Type check passes: `npx astro check` — 87f3f68
- [x] 1.5 Production build passes: `npm run build` — 87f3f68
