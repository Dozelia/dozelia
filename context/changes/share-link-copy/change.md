---
change_id: share-link-copy
title: Copy-link button on the created share link page (S-50)
status: impl_reviewed
created: 2026-11-01
updated: 2026-11-01
archived_at: null
---

## Notes

Roadmap slice S-50. "Kopiuj link" on /summary/share copies the newly created link with "Skopiowano" / "Link skopiowany do schowka." feedback; the read-only select-on-focus field stays as the no-JS / clipboard-refused fallback. The link is never stored, logged, sent or persisted by the copy code. No change to share/revoke routes, database or shared page.
