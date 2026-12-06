---
change_id: page-load-error-states
title: Show load failures on /weight and /profile instead of fake empty states
status: archived
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06T16:16:42Z
---

## Notes

Deferred part of test-plan phase 4 (R6). When a Supabase read fails, /weight and /profile still render an empty
state, so the user believes there is no data. Follow the dashboard pattern from refactor-opportunities: a loader in
`src/lib/services/` that returns per-read `failed` flags, one alert on the page, no fake empty state, and the error
logged with its code (test-plan §6.6, "Pages").
