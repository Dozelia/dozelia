# Decisions — taper-pl-decimals (S-32)

Unattended run; every question auto-answered with the "(Recommended)" option or, where none was labelled, by: least risk, reversible, smallest scope, existing repo pattern, roadmap/PRD fit.

- plan — Does the complexity assessment (LOW, 0 substantive questions — roadmap S-32 + lesson "Format decimals with pl-PL for display" settle every decision) match? → ⭐ Recommended: LOW, 0 questions — the slice touches one page and one helper; the roadmap risk line fixes the value/display split.
- plan — Where should the pl-PL decimal formatter live? → ⭐ Recommended: shared `formatPlDecimal` in `src/lib/utils.ts` next to `plPlural` — matches the existing pl-PL helper module, is unit-testable, and avoids a third local `toLocaleString` copy; the dashboard's local `formatNumber` is left untouched (out of scope).
- plan — How is the fix held against regression? → ⭐ Recommended: unit tests (formatter over every ladder value + `parseTaperDose` round-trip on the dot form) plus a before/after text capture of the page — smallest guard that proves both halves of the roadmap risk line; no new repo-wide scan.
- plan — Does the phase breakdown look right (one phase)? → ⭐ Recommended: Approve phases — a single file pair change does not benefit from splitting.

FOLLOW-UP: `src/pages/dashboard.astro:107` defines a local `formatNumber` that duplicates the new `formatPlDecimal`; switching it over is a separate refactor outside S-32.

- plan-review — F1 (roadmap mentions copy scan, which cannot catch dot decimals) → Disagree/dismiss — plan already guards with unit tests + grep; verdict SOUND, no plan edits.
- implement — Execution mode (delegate vs in-context) → in context — tiny 4-file change, delegation would cost more than it saves.
- implement — Dirty-path prompt (roadmap.md pre-dirty) → Continue, stage only planned set (Recommended) — roadmap flip to in-progress left unstaged in the working tree.
- implement — Manual-gate/commit-message approvals → proceed/approve as proposed (Recommended) — unattended run; manual rows verified below.

Manual verification evidence (production preview on :4517, local Supabase, signed-in test user, deleted afterwards):

- 1.6 verified — ozempic&dose=0.25: `<option value="0.25" selected> 0,25 mg`, schedule cell "0,25 mg, raz w tygodniu".
- 1.7 verified — mounjaro&dose=12.5: "12,5 / 7,5 / 2,5 mg, raz w tygodniu"; `value="12.5" selected`.
- 1.8 verified via source diff — `git diff src/pages/taper.astro` changes only the import and the two dose expressions; wegovy&dose=2.4 renders "2,4/1,7/0,5/0,25 mg" with dot option values, all other text untouched. (No old-build capture taken.)
- Break-check: replacing `toLocaleString("pl-PL")` with `String(value)` turned utils tests red; restored.

NEEDS HUMAN CHECK:

- 1.9 (browser user): on /taper pick a dose in the select and press "Pokaż harmonogram"; the URL should keep a dot value (e.g. `dose=0.25`) and the matching schedule should load.
