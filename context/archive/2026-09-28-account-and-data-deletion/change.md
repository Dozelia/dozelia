---
change_id: account-and-data-deletion
title: Account and data deletion
status: archived
created: 2026-09-28
updated: 2026-10-05
archived_at: 2026-10-05T20:58:43Z
---

## Notes

Roadmap S-05, pulled forward ahead of S-04 (tapering plan) on 2026-09-28 per user decision — S-04 remains blocked on the tapering-rule Unknown (Open Roadmap Question #2), and the deadline favors not leaving S-05 idle behind it.

Consequence carried from the roadmap's own risk note on S-05: this slice was originally sequenced last specifically so deletion could purge a _complete_ table inventory. Doing it before S-04 means deletion will only cover what exists today — `profiles` and `doses` (no tapering-plan table yet, since S-04 hasn't shipped). When S-04 eventually lands, its schema must be added to this deletion path as a follow-up — track that explicitly rather than assuming this slice already covers it.
