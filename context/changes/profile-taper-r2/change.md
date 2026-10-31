---
change_id: profile-taper-r2
title: Profile, account deletion and tapering plan in the round 2 design (S-52)
status: impl_reviewed
created: 2026-10-31
updated: 2026-11-01
archived_at: null
---

## Notes

Roadmap slice S-52 (M-12 Redesign round 2). Outcome: user can use the profile, account deletion and tapering plan inside the new navigation and patterns, with their content unchanged. PRD refs MS-06, MS-07. Prototype source: prototype/r2-screens.jsx and r2.css (profile, tapering plan). Account deletion keeps typed DELETE confirmation (button disabled until exactly DELETE, field error wording unchanged; API route and deletion logic unchanged). TAPER_DISCLAIMER and taper ladders unchanged; doses keep pl-PL decimal comma. No prototype text. Reuse src/components/EmptyState.astro and the S-47/S-48/S-49 page rhythm.
