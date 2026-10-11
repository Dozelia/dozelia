# A Scan Over Every Screen Fails the Build on Hard-Coded Colours (S-26) — Plan Brief

> Full plan: `context/changes/ui-literal-gate/plan.md`
> Decisions and before count: `context/changes/ui-literal-gate/decisions.md`

## What & Why

User can rely on the app staying consistent, because a scan over every screen and component fails the build when a hard-coded colour is added. S-21 built the scan but pointed it at the dashboard only; S-23…S-25 redesigned the other screens and left widening the gate to this slice.

## Starting Point

`src/lib/color-scan.repo.test.ts` scans 8 hand-listed dashboard files. A scan of all 29 `.astro`/`.tsx` files under `src/` finds 4 literals, all in the unused `src/components/ui/LibBadge.astro`; the warning-as-text guard finds 0. The `bg-cosmic` hex utility in `global.css` is used by no view.

## Desired End State

`npm test` (a CI step) scans every `.astro`/`.tsx` under `src/`, found by walking the tree, and fails on any hard-coded colour or on `warning` used as text. Exceptions need an allow-list entry with a reason, and a stale entry fails the test. Findings outside the allow-list: 0; the allow-list is empty.

## Key Decisions Made

| Decision                 | Choice                                                      | Why (1 sentence)                                                                 |
| ------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------------- |
| LibBadge literals        | Swap to `secondary` / `accent` token pairs                  | Text-label badge, not a logo, so no literal is legitimate; no new tokens needed. |
| Allow-list contents      | Empty, with `file`/`match`/`reason` shape and rot checks    | Before scan found no legitimate literal.                                         |
| Allow-list logic         | Pure `partitionByAllowList` in `color-scan.ts`, unit-tested | Logic is proven even while the list is empty.                                    |
| File discovery           | Recursive walk of `src/`, plus a walk self-check            | No hand-maintained list to forget.                                               |
| Warning guard            | Widened to every scanned file                               | Before count is 0.                                                               |
| `bg-cosmic` legacy entry | Kept in `LEGACY_LITERAL_COLOR_UTILITIES`                    | Existing unit tests use it and must keep passing.                                |
| conventions.md           | Unchanged                                                   | Nothing in it becomes untrue.                                                    |

## Scope

**In scope:** LibBadge colour swap; delete `@utility bg-cosmic`; walk-based gate with allow-list and rot checks; widened warning guard; `CLAUDE.md` UI rule sentence; before/after counts.

**Out of scope:** new tokens, wording or layout changes, deleting LibBadge, scanning `.ts`/`.css`, copy-scan false positives, `/design-sync`, site header, any server or database work.

## Architecture / Approach

Clean first (Phase 1), then widen (Phase 2), then document (Phase 3) — the roadmap risk requires the gate to widen only after every screen is clean. `findHardCodedColors` is unchanged; only the file set and the allow-list filter around it change.

## Phases at a Glance

| Phase                          | What it delivers                                     | Key risk                                                   |
| ------------------------------ | ---------------------------------------------------- | ---------------------------------------------------------- |
| 1. Clean literals, drop cosmic | 0 findings over all of `src/`                        | Removing a utility something still uses (grep proof)       |
| 2. Widen the gate              | Walk + allow-list + rot test + widened warning guard | Walk silently misses files (self-check + negative control) |
| 3. Rule text and after count   | CLAUDE.md sentence; counts in decisions.md           | Editing inside the `10x-cli` markers                       |

**Prerequisites:** S-24 and S-25 merged (done).
**Estimated effort:** ~1 short session, 3 small phases.

## Open Risks & Assumptions

- `.ts` and `.css` files stay unscanned; a palette class in a `.ts` helper would slip through (none today; FOLLOW-UP).
- LibBadge's new look is unreviewed, but no page renders it.

## Success Criteria (Summary)

- `npm test` green with 0 findings outside an empty allow-list across 29 files.
- A palette class added to any page or component turns `npm test` red; a stale allow-list entry does too.
- `CLAUDE.md` says the gate covers every screen.
