# Decisions — nausea-next-to-dose (autonomous run)

Unattended run: no human answered; the Recommended / least-risk option was picked.

- plan — Complexity assessment and question budget → LOW, recommended budget, no further questions — one pure function, one query, one display line; roadmap and S-38 settle the rest.
- plan — What counts as "the days after a dose"? → dose date through the day before the next later dose, capped at 7 days and at today — roadmap Unknown recommends "until next dose, short cap, plain counts".
- plan — Cap value → 7 days — a display window, not a clinical threshold; constant `NAUSEA_WINDOW_DAYS`.
- plan — Two doses on the same date (undefined term "next dose") → next strictly later date; same-date doses share a window — avoids an id/creation-time tiebreak.
- plan — Display form → "Nudności: N dni po dawce" / "Brak zapisanych nudności po dawce" — plain counts, no interpretation.
- plan — Lookup failure → no line shown — never claim "none" on an error.
- plan — Phase structure approval → approved (2 phases) — recommended option.

## Plan review (autonomous)

- plan-review — F1 WARNING: nausea lookup has no upper bound; the 1000-row `max_rows` could silently truncate and show a false "Brak" → fixed: treat >= 1000 rows as failed lookup (no line); corrected the "at most 364 rows" claim.
- plan-review — F2 WARNING: window function must not rely on input order → fixed: stated in contract plus an unsorted-input unit test.
- plan-review — F3 OBSERVATION: smoke assertion placement and "Brak" coverage unspecified → fixed: placed after the "checkbox checked" step, also asserts the older dose's "Brak" line.
- plan-review — Verdict: SOUND after fixes. Grounding 6/6 paths, symbols and line regions ✓, Progress↔Phase ✓. docs/reference/contract-surfaces.md absent, skipped. Manual 2.7 stays browser-only (NEEDS HUMAN CHECK).

## dashboard.astro regions touched (S-37 overlap)

1. Import line for `@/lib/services/nausea` (frontmatter, line ~6).
2. A new block right after the `doseHistoryView(historyData)` line (~68) plus one `let nauseaCounts` next to `let nausea` (~43).
3. The single `<DoseHistory ... />` element (~368): one added prop.

## FOLLOW-UP

- FOLLOW-UP: S-40 doctor summary can reuse `nauseaDaysAfterDose` or read `nausea_days` directly.

## NEEDS HUMAN CHECK

- 2.7 — browser user: open /dashboard with doses and a saved nausea day; check the new muted line under each history row (spacing, dark mode, narrow width, readable contrast).
