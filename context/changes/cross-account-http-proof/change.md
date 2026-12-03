---
change_id: cross-account-http-proof
title: Prove cross-account isolation and share-link lifecycle at the HTTP layer
status: impl_reviewed
created: 2026-11-03
updated: 2026-12-03
archived_at: null
---

## Notes

Test-plan Phase 3: prove at the HTTP layer that one signed-in account can never read, edit, delete, revoke or export another account's doses, weights, nausea days, profile or share links (R1), and that a share link stops showing data once revoked, expired or its account is deleted, and never shows more than the owner's summary (R2).
