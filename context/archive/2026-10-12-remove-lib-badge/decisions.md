# Decisions — remove-lib-badge (S-33)

Auto-answered questions (unattended run; "(Recommended)" option taken):

- plan — Complexity assessment and question budget? → LOW, 0 substantive questions (Recommended: settled input) — roadmap S-33 fixes the outcome and the risk; the importer search is mechanical, not a user decision.
- plan — `.design-sync/NOTES.md:5` names `LibBadge.astro` as "Astro and not importable"; leave it or drop the clause? → drop only the LibBadge sentence (Recommended) — after deletion the note would describe a file that no longer exists; the five synced components and the rest of the note are unchanged, and no re-sync is needed (LibBadge was never synced).
- plan — Touch archived plans/decisions that mention LibBadge? → no (Recommended) — `context/archive/` is immutable; those mentions are history.
- plan — Phase breakdown? → one phase: delete file + fix the stale note, then run lint, unit tests (colour scan), `astro check`, build (Recommended) — single-file deletion, nothing to stage.

Planning evidence (2026-10-12):

- `grep -rn LibBadge` outside `node_modules`/`.git`/`dist`: no hit under `src/`, `scripts/`, `supabase/`, tests or config. Hits only in `context/archive/**` (history), `context/foundation/roadmap.md` (slice text), and `.design-sync/NOTES.md:5`.
- `src/lib/color-scan.repo.test.ts`: `COLOR_ALLOW_LIST` is empty (`:13`); `KNOWN_SCREEN_FILES` (`:15-24`) does not list LibBadge; the walk discovers files itself and the ui-dir check reads the directory, so deleting the file needs no test edit.
- File history: added in `a03caab` (scaffold), token-swapped in `ecd549c` (S-26).
- plan-review — Triage findings? → none; verdict SOUND, plan.md unchanged — grounding confirmed (no importer, colour scan reads directory at run time, NOTES.md:5 is the only live reference).

Implement (2026-10-12):

- implement — Phase 1 exec mode? → implemented in this context (one-file delete; delegation would cost more than it saves) — deviation from "(Recommended)" noted.
- implement — Commit message approval → approve as proposed (Recommended).
- implement — Dirty roadmap.md was pre-existing → flipped S-33 to in-progress but left it unstaged (Continue — stage only planned set).
- Gates: grep LibBadge no hit; `npm test` 215 passed; `npx astro check` 0 errors; `npm run build` OK; `npm run lint` clean (first run showed astro/client type errors before `astro check` generated types, re-run clean).
- Manual verification: none required (plan). NEEDS HUMAN CHECK: none.

Impl-review (2026-10-12):

- impl-review — Triage findings? → none; verdict APPROVED, 0 findings (report in reviews/impl-review.md) — diff matches plan, gates re-run green (lint, tests, astro check, build). NEEDS HUMAN CHECK: none.
