# Decisions — polish-screen-copy

Auto-answered questions (unattended run).

- plan — Does the complexity assessment (MEDIUM, 6 questions) match expectations? → Recommended budget — about 20 files of copy plus one new automated check; no data model or API changes.
- plan — Client-side validation messages in the auth and profile React forms: translate here or leave to S-18? → Translate here (S-17) — they live in components, the S-17 scan covers components and would fail otherwise; S-18 keeps API routes and Supabase error mapping.
- plan — Welcome page still carries the starter's developer marketing copy: translate literally or replace? → Replace with short Polish Dozelia copy describing only shipped features (dose journal, cycle-day meal plan, therapy exit plan) — a literal translation of "production-ready starter" is still not product copy; no new claims beyond what the app already does.
- plan — What goes on the scan allow-list? → Product and drug names (Dozelia, Ozempic, Mounjaro, Wegovy), units (mg, g, kg, g/kg), the DELETE confirmation token, and proper names/abbreviations in source citations — roadmap S-17 Unknown asks for an explicit, short list.
- plan — Translate the DELETE confirmation token to USUŃ? → Keep DELETE (allow-listed), translate the text around it — the token is an API contract (`src/pages/api/account/delete.ts` z.literal) and a smoke-test input; changing it touches S-18's files in the same wave.
- plan — How is the "fails on new English strings" check built? → Vitest test (runs in CI via `npm test`) scanning page/component sources and the display-copy constants against an English marker-word list minus the allow-list — no new tool or CI step.
- plan — Inline clinical disclaimers on dashboard/taper being re-worded: leave inline or move to pinned constants? → Move to exported constants pinned in unit tests — lessons.md "Pin required clinical disclaimer wording with an automated check".
- plan — Polish wording of existing clinical disclaimers and protein messages → Faithful translation of the existing English meaning, nothing added or removed — contract forbids inventing clinical content; translation keeps meaning and is flagged for human review below.
- plan — Does this phase breakdown look right? → Approve phases — scanner first, copy in two passes, repo-wide gate last so every phase stays green.

## NEEDS HUMAN CHECK

- Native-speaker review of the Polish wording of the clinical disclaimers (dashboard cycle notice, meal-plan notice, taper notice, protein guard / opt-out messages) — faithful-translation check, not new content.

- Phase 2: client-side validation messages on sign-in/sign-up (empty fields, bad email, short password, mismatch) read in Polish in a browser; Welcome.astro copy is new Polish text (not a translation) — native-speaker check.

## FOLLOW-UP

- FOLLOW-UP: S-18 should not re-translate the client-side validation messages in `SignInForm`, `SignUpForm`, `ProfileForm` — S-17 owns them; S-18 owns `src/pages/api/**` and Supabase error mapping (the dashboard/profile `{error}` query-string text stays English until S-18).
- FOLLOW-UP: The DELETE confirmation token stays English; a later change could switch it to USUŃ in component, API schema and `scripts/smoke.mjs` together.

## plan-review (unattended)

- plan-review — F1 scanner false positives on code literals → Fix in plan — scan JS literals only if whitespace/uppercase-start; keeps allow-list short per roadmap.
- plan-review — F2 `drugs.ts` source labels untranslated but scanned → Fix in plan — added to Phase 3; document names kept as published, no new content.
- plan-review — F3 unlisted auth components / `todayInWarsaw` → Fix in plan — added check note and scope exclusion (lessons.md).
- plan-review — Verdict SOUND after fixes; report at reviews/plan-review.md.
- implement — Per-phase execution mode → Delegate to a subagent (Recommended) — keeps context lean
- phase 2 — Manual-confirmation pause → skipped per autonomy contract; 2.5 left unticked (browser-only) — listed under NEEDS HUMAN CHECK.
- phase 2 — Verification env → `npm run dev` exits in this sandbox (workerd), so pages were checked with `npm run build` + `npm run preview --port 4399` against local Supabase (.dev.vars, gitignored). Evidence 2.4: `/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` return `lang="pl"`, titles Dozelia / Logowanie / Rejestracja / Sprawdź swoją skrzynkę e-mail, 0 hits for Sign in/Sign up/production-ready/Not signed in.
