---
name: next-milestone
description: Plan the next roadmap milestone: close the finished one, open the next via /10x-roadmap, and stop for the user to approve the slice list. Use before /ship-milestone. Trigger phrases "next milestone", "plan next features", "co dalej na roadmapie".
allowed-tools:
  - Read
  - Bash
  - Skill
  - AskUserQuestion
---

# /next-milestone — plan the slice list

Planning only. Never implement, never start herdr workers.

Model: this step runs once per milestone and decides what gets built, so it deserves the strongest model. If the current session is not on `claude-opus-5-5`, tell the user to `/model` switch before continuing. Never use a model above Opus.

1. Read `context/foundation/roadmap.md` frontmatter (`milestone_id`, `milestone_status`).
2. If the milestone is `open` and every slice is `done`, invoke `/10x-roadmap` to close it. If slices remain, report them and stop — `/ship-milestone` is the next step, not this one.
3. Invoke `/10x-roadmap` to open the next milestone from `context/foundation/prd.md` (and any backlog/open questions the user names).
4. Print the "At a glance" table of the new milestone: ID, Change ID, Outcome, Prerequisites, and the parallel waves (slices whose prerequisites are all met together).
5. Ask the user to approve, reorder, drop or add slices. Apply edits to `roadmap.md` in place. Stop.

Output ends with: "Run `/ship-milestone` from inside a herdr pane."
