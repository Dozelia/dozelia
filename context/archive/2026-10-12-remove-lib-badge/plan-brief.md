# Remove the unused LibBadge component — Plan Brief

> Full plan: `context/changes/remove-lib-badge/plan.md`

## What & Why

Roadmap slice S-33 (MS-02): delete `src/components/ui/LibBadge.astro`, a scaffold leftover no screen imports, so the app ships no dead UI component.

## Starting Point

The component exists only because of the initial scaffold; S-26 swapped its colours to tokens and recorded its deletion as a follow-up. No file under `src/`, `scripts/` or `supabase/` names it; `.design-sync/NOTES.md:5` mentions it in one sentence.

## Desired End State

The file is gone, the design-sync note no longer names it, and lint, unit tests (colour scan included), `astro check` and build pass. Nothing visible changes.

## Key Decisions Made

| Decision          | Choice                          | Why (1 sentence)                                                      |
| ----------------- | ------------------------------- | --------------------------------------------------------------------- |
| Questions         | None (LOW, settled input)       | The roadmap fixes outcome and risk; the importer check is mechanical. |
| Design-sync note  | Drop only the LibBadge sentence | It would otherwise describe a deleted file; nothing to re-sync.       |
| Archived mentions | Leave untouched                 | `context/archive/` is immutable history.                              |
| Colour-scan test  | No edit                         | It walks the tree and reads the ui dir; allow-list is empty.          |

## Scope

**In scope:** delete `LibBadge.astro`; remove its sentence in `.design-sync/NOTES.md`; run the CI gates.

**Out of scope:** archive files, roadmap wording, `/design-sync` re-run, any other component or test.

## Phases at a Glance

| Phase                                         | What it delivers          | Key risk                                |
| --------------------------------------------- | ------------------------- | --------------------------------------- |
| 1. Delete LibBadge and confirm the gates pass | File removed, gates green | A hidden importer (checked: none found) |

**Prerequisites:** none.
**Estimated effort:** one short session.

## Open Risks & Assumptions

- Assumes no dynamic/string-built import of the file; grep found no `LibBadge` string anywhere in live code.

## Success Criteria (Summary)

- `LibBadge.astro` is gone and no live file names it.
- `npm run lint`, `npm test`, `npx astro check`, `npm run build` all pass.
