---
change_id: ci-cd-code-review
title: AI code review of every pull request to master in GitHub Actions
status: archived
created: 2026-12-06
updated: 2026-12-06
archived_at: 2026-12-06T14:26:57Z
---

## Notes

introducing first ci/cd workflow for pr code reviews. The reviewer agent lives in `tools/code-reviewer`
(AI SDK 7 ToolLoopAgent, OpenRouter, zod schema). Requirements: `requirements.md` in this folder.
