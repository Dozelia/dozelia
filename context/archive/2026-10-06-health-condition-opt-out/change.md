---
change_id: health-condition-opt-out
title: Health-condition opt-out hides the protein goal (roadmap S-13)
status: archived
created: 2026-10-06
updated: 2026-10-06
archived_at: 2026-10-06T09:37:34Z
---

## Notes

Deliver roadmap slice S-13. Decisions are fixed in context/foundation/protein-rule-sources.md, section 'Decisions for S-12 and S-13' (decision 3): one yes/no profile setting, off by default, labelled 'My doctor has advised a different protein intake (for example because of kidney disease)', with an explicit consent statement (stored only to hide the protein goal, changeable any time). No diagnosis or condition list stored. When on, the dashboard shows no protein goal and no protein-based meal list, and shows a plain doctor-or-dietitian message. Extend the S-12 ProteinTarget result type in src/lib/services/protein.ts with a second withheld reason. Pin message wording in unit tests. Additive migration only (boolean column with default); RLS unchanged but verified; account deletion removes it. Weight guard from S-12 untouched beyond composition. No new tables, no PRD change, no privacy-policy text.
