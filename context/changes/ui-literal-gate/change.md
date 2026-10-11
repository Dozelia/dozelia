---
change_id: ui-literal-gate
title: Build-failing hard-coded colour scan over every screen and component (S-26)
status: impl_reviewed
created: 2026-10-11
updated: 2026-10-11
archived_at: null
---

## Notes

Roadmap slice S-26: widen the dashboard-scoped colour scan to every .astro and .tsx file under src/, with a justified, rot-proof allow-list, so `npm test` fails the build when a hard-coded colour is added.
