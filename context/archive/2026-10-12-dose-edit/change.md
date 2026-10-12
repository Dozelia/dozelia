---
change_id: dose-edit
title: Edit the latest logged dose (drug and date) with the same guards as a new dose
status: archived
created: 2026-10-12
updated: 2026-10-12
archived_at: 2026-10-12T07:11:31Z
---

## Notes

Roadmap slice S-28. Reuses S-27 (dose-duplicate-guard) trigger rule and `dose_duplicate` error code; decisions in context/archive/2026-10-11-dose-duplicate-guard/. Decided scope: edit the latest dose only (the one the dashboard shows), edit drug and date, refuse a future date and a duplicate with the same rules as a new dose, owner-only UPDATE RLS policy with WITH CHECK, isolation test extended (another account's update changes 0 rows) with a canary, prove an edit that changes which dose is latest still yields a correct cycle day. New Polish wording goes into the existing copy catalogue, covered by the English-string scan; no invented clinical wording. Use todayInWarsaw for dates.
