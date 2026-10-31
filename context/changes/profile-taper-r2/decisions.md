# Decisions — profile-taper-r2 (S-52)

Unattended run. Every question below was auto-answered with the "(Recommended)" option or, where none was labelled, by: least risk to user data, reversible, smallest scope, existing repo patterns, roadmap slice and PRD refs.

## Auto-answered questions

- plan — Complexity assessment and question budget? → LOW, 4 questions (Recommended) — two pages that S-25 already restyled to round 1 and S-46 already put in the shell; the round-2 delta is small and every behaviour/wording rule is fixed by the slice notes.
- plan — `src/components/EmptyState.astro` is named in the slice notes as merged, but it does not exist on this branch (it was added in `1e022cb` on `slice/weight-timeline-r2`, S-48, which is not merged into master or this branch). Wait for it, copy it, or build without it? → Build without it (Recommended: smallest scope, no dependency on an unmerged branch) — neither screen needs an empty state: the round-2 README removed the tapering "Brak harmonogramu" empty state ("the app shows nothing below the form until a schedule exists"), and the profile has no list.
- plan — Page rhythm: adopt the prototype's `.page` values (bottom padding 48/64 px) or the S-47/S-49 `<main>` classes? → S-49 classes (`@container mx-auto flex w-full max-w-[720px] flex-col gap-5 px-4 py-6 md:px-8 md:py-10`) (Recommended) — keeps the screens one family with `/summary` and `/summary/share`; 720 px and the 20 px gap equal the prototype `.page`; the h1 desktop step already comes from `AppShell.astro:127`.
- plan — Tapering "Wróć do panelu" back link shown in `r2-screens.jsx:37`? → Not added (Recommended) — `r2.css:42` hides `.back` in round 2, the S-46 copy table says back links are removed everywhere, and the shell is the navigation.
- plan — The prototype disables the tapering selects and profile inputs while busy (`r2-screens.jsx:18,21,54`). Copy that? → No; keep disabling only the submit button (Recommended) — disabled controls are not submitted, so the GET `drug`/`dose` and the profile POST would lose values (same finding as S-49).
- plan — Prototype moves the protein consent statement inside the checkbox label as `<small>` (`r2-screens.jsx:62`). Copy that? → No; keep the separate `<p id="doctor-advised-consent">` linked by `aria-describedby` (Recommended) — same wording, keeps the accessible name short and the text capture identical.
- plan — `profile.astro` and `taper.astro` destructure only `{ data }` from lookups whose `null` selects a fallback (empty form; no preselected drug). Fix here or FOLLOW-UP? → Fix here, server log only (Recommended by lessons.md "Log the error of every lookup whose null result changes behaviour", applies to plan/implement) — no visible change; the fallbacks are deliberate and do not feed a clinical figure.
- plan — Phase breakdown? → Approve phases (Recommended): 1 baseline capture, 2 restyle + pins, 3 after capture and proof.

## Notes

- The DELETE confirmation, its disabled gate (`value !== CONFIRM_TEXT || pending`), the `confirm_delete` / `account_delete_failed` wording, `/api/account/delete` and its logic stay unchanged. `confirm_delete` is pinned in `src/lib/errors.test.ts:48`; `TAPER_DISCLAIMER` in `src/lib/services/taper.test.ts:6-12`. The plan adds a repo test pinning the client-side gate.
- Doses already render through `formatPlDecimal` (`taper.astro:89,124`), so the round-1 FOLLOW-UP about `0.25 mg` is closed; the capture proves the comma stays.
- Dev/preview port for this slice: 4361. Local Supabase 127.0.0.1:54321 is shared; never start, stop or reset it.

## FOLLOW-UP

- FOLLOW-UP: Roadmap S-48 (`weight-timeline-r2`) is marked `proposed` and its branch is not merged; the slice notes for S-52 say it is merged. The orchestrator should confirm S-48's state before relying on `EmptyState.astro` in other slices.

## NEEDS HUMAN CHECK

(filled in during implementation)

## Plan review (auto-answered)

- plan-review — Report action? → Save report and triage (Recommended; no human) — fixes F1-F3 applied as "Fix in plan"; verdict SOUND. No manual rows ticked.

## Implementation log

- implement — Execution mode for phase 1? → Implement in this context (small slice, unattended; no subagent needed).
- implement — roadmap.md was already dirty (status `planning`) before entry → flipped S-52 to `in-progress` in the working tree, NOT staged (per skill rule), orchestrator owns that file.
- Phase 1 — "Before" capture date (Europe/Warsaw) 2026-10-31; `git status --short src/` empty at capture time; dev server port 4361; 12 states, every synthetic account deleted (`/?deleted=1`); wrong-case `confirm=delete` redirected to `/profile?delete_error=confirm_delete`.
