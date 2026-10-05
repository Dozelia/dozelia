---
change_id: therapy-exit-tapering-plan
title: Therapy-exit tapering schedule page
status: archived
created: 2026-10-05
updated: 2026-10-05
archived_at: 2026-10-05T21:20:17Z
---

## Notes

Roadmap S-04 (FR-010), previously blocked on PRD Open Question #2 (the tapering rule). User delegated the rule on 2026-10-05: the agent drafts it, it ships as a clearly-labelled unverified placeholder, to be confirmed by the user or a clinician.

Decisions (2026-10-05):

- Current dose strength: user picks it on the tapering page (no schema change; `doses` stores only drug + date).
- UI: new protected `/taper` page, linked from the dashboard.
- Prominent "informational only, not medical advice, agree with your prescriber" notice. Static schedule; no automatic dosing changes (PRD).
- Follow-up carried from S-05: any table this slice adds must reference `auth.users` with `on delete cascade` (this slice plans no table).
