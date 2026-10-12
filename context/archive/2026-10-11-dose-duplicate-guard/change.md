---
change_id: dose-duplicate-guard
title: Refuse a second dose with the same drug and date
status: archived
created: 2026-10-11
updated: 2026-10-12
archived_at: 2026-10-12T06:50:11Z
---

## Notes

Roadmap slice S-27 (M-7 dose-correction). Production-data rule for the migration: it must neither fail on existing duplicate rows nor delete health data; if no safe handling is derivable, ship the guard so it does not touch existing rows and record the production handling as FOLLOW-UP.
