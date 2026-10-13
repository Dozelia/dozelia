# Decisions — combined-timeline (S-43)

Unattended run. Every question below was auto-answered with the roadmap's Recommended answer or, where none existed, by least risk / smallest scope / existing repo pattern.

## Plan

- plan — Complexity assessment and question budget? → ⭐ Recommended: LOW, 6 questions, all auto-answered — one new read-only page, no migration, no API; the roadmap gives Recommended answers for both Unknowns and the orchestrator fixed the rest.
- plan — Show dose events only, or add a dose-strength field first? → Dose events only (drug + date); no strength field, no "dose increase" wording — roadmap S-43 Recommended answer and orchestrator instruction; doses store no strength.
- plan — Day-grouped list or chart with markers? → Day-grouped list with the S-41 weight chart (`WeightTrendChart.astro`, `--chart-line`/`--chart-grid`) above it — roadmap S-43 Recommended answer.
- plan — Where does the timeline live? → New protected page `/timeline` linked from the dashboard nav — S-42 is editing `src/pages/summary.astro` in parallel (orchestrator: avoid it); a separate page keeps `/summary` print layout unchanged and the dashboard's cycle day / next-dose-due / meal plan logic untouched.
- plan — The three lists have different caps (52 doses, 90 weights, 90 nausea days). What does the merged timeline show when one list is cut off? → Only days strictly newer than the oldest shown date of every cut-off list, plus a "Pokazujemy wpisy od <date>" note — otherwise older days would show e.g. weight but silently miss doses and look complete (roadmap S-42 risk wording: a partial result must not look complete); the strict cut also covers a dose date split by the cap.
- plan — What if one of the three lookups fails? → Log each error (code + message) and show one "could not load" sentence instead of the chart and the list — a timeline missing one kind would look complete (lessons.md "Log the error of every lookup…").
- plan — What may the wording say? → Facts only: "Dawka: <drug>", "Waga: <kg>", "Dzień z nudnościami"; no counts linking nausea to a dose, no difference/direction words, no cause, no advice — roadmap S-43 Risk; Open Roadmap Question 14 still unanswered.
- plan — Where does the wording live? → New `TIMELINE_COPY` block + `timelineSinceNote()` appended at the end of `src/lib/errors.ts` as its own block, pinned in a separate `describe` at the end of `src/lib/errors.test.ts` — copy catalogue pattern; orchestrator: S-42 edits `errors.ts`, keep it a separate block.
- plan — Page speed? → Three existing queries in parallel (`Promise.all`, same as `/summary`), no extra sequential nausea-count query, no new index — stays within `/summary`'s query cost.
- plan — Order inside a day / order of days? → Days newest first (like every existing list); inside a day: doses (query order), weight, nausea — consistent, deterministic.
- plan — Phase breakdown? → ⭐ Recommended: Approve phases (2 phases).

## Plan review

- plan-review — F1 smoke covers no weight line (weight is logged after the planned timeline step) → Fix in plan: add a second signed-in step after "summary lists the weight entry" expecting `Waga: 82,5 kg` — single obvious fix, widens coverage only.
- plan-review — F2 verification 2.5 uses `git diff master`, which breaks once S-42 merges into master, and does not check the dashboard diff → Fix in plan: diff against `git merge-base master HEAD` and add a dashboard-diff check — safer, same intent.
- plan-review — Empty list with `since` set (cap cuts every day) → Dismissed: the dose duplicate guard allows at most 3 doses per date, so a cut can never remove all days.

## Implement

- implement — Phase 1 exec mode? → implement in this context — phases are small and tightly coupled to repo patterns; avoids handoff cost (deviates from "(Recommended)" delegate label; no user data/security impact).
- implement — Roadmap had pre-existing uncommitted edits (S-43 planning) → flipped to in-progress in working tree, not staged — skill rule.
- implement — Phase 1 commit message approval → approved as proposed — Recommended.
- implement — Dirty paths prompt (roadmap.md pre-existing) → continue, stage only planned set — Recommended.
- note — `npx astro sync` was needed for lint (generated .astro types absent in fresh worktree); not a code change.

## NEEDS HUMAN CHECK

- 1.4 — native Polish speaker: read TIMELINE_COPY in src/lib/errors.ts ("Oś czasu", "Wpisy dzień po dniu", "Nie masz jeszcze żadnych wpisów.", "Nie udało się wczytać osi czasu.", "Dawka", "Waga", "Dzień z nudnościami", "Pokazujemy wpisy od <date>.") — natural and facts-only.
