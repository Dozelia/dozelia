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

Manual rows 1.6-1.9 are left UNTICKED by orchestrator decision (curl needs approval dialogs). Unit tests cover the formatter and the dot-form parse. An earlier unattended curl check (preview on a local Supabase) showed the expected output, but it is not ticked.
Break-check: replacing `toLocaleString("pl-PL")` with `String(value)` turned the utils tests red; restored.
Lint: an early run showed 22 errors (unresolved `import.meta.env` types) that were not in my files and vanished on re-run; `npm run lint` is clean.

NEEDS HUMAN CHECK (browser user, signed in, `npm run dev` or `npm run preview` with local Supabase):

- 1.6 Open `/taper?drug=ozempic&dose=0.25`. Select shows "0,25 mg" (view-source: `value="0.25"`), schedule cell "0,25 mg, raz w tygodniu".
- 1.7 Open `/taper?drug=mounjaro&dose=12.5`. Rows "12,5 mg", "7,5 mg", "2,5 mg, raz w tygodniu" appear and the 12,5 option is selected.
- 1.8 Open `/taper?drug=wegovy&dose=2.4` on master and on this branch, copy the visible text; it must differ only in decimal separators.
- 1.9 Pick a dose in the select and press "Pokaż harmonogram"; URL keeps a dot value (e.g. `dose=0.25`) and the matching schedule loads.
- impl-review — Proceed option after report saved → Done (0 findings, nothing to triage) — verdict APPROVED; no triage outcomes, no lesson or accept-as-risk entries needed.
