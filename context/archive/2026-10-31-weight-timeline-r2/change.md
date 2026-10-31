---
change_id: weight-timeline-r2
title: Weight and timeline screens in the round 2 design
status: archived
created: 2026-10-31
updated: 2026-10-31
archived_at: 2026-10-31T22:48:41Z
---

## Notes

Roadmap slice S-48 (MS-03, MS-07). Prototype source: `context/design/redesign-round-2/prototype/r2-data.jsx` and `r2.css`. Add `--chart-axis` (both themes) and move `--chart-line` / `--chart-grid` to the values in `tokens.md`, keeping AA and the chart-token repo test meaningful. Keep the app's number weight field (orchestrator decision). Chart keeps its text alternative with the same numbers and no direction word. A failed lookup still shows the empty state. Shell (`AppShell.astro`, `src/lib/navigation.ts`, its tokens) is out of scope. Wording frozen — prove with a before/after text capture as S-46 did.
