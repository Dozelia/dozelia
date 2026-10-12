# Decisions — dose-delete-any (S-31)

Auto-answered questions from the unattended run.

Scope fixed by the lead: roadmap S-31 (MS-03, FR-003, FR-004) — delete any dose in the history; cycle day, next-dose-due and meal plan follow the dose that is the latest afterwards, or the empty "log your first dose" state when none is left.

- new — Next step after creating the change folder → `/10x-plan dose-delete-any` — default; lead asked for a plan.
- plan — Does the complexity assessment (LOW, 4 questions) match expectations? → "⭐ Recommended: 4 questions (Recommended)" — the delete route already accepts any owned dose id and RLS `doses_delete_own` is proven by `rls_isolation.test.sql`; the change is one component, the dashboard, copy and smoke. No schema or policy change.
- plan — Does deleting a dose need a confirmation step? (roadmap Unknown, Block: no) → "⭐ Recommended: two-step per row via `<details>`: a "Usuń" toggle reveals a destructive confirm button naming the drug and date (Recommended)" — guards against hitting an older row by mistake; works without JS; same disclosure pattern as the existing "Popraw tę dawkę" toggle (`dashboard.astro`), and checkable by curl.
- plan — Where does the delete control live? (roadmap Unknown: today it shows only when a weight is set) → "⭐ Recommended: in every history row regardless of weight, and remove the "Usuń tę dawkę" button from the meal-plan card (Recommended)" — one delete path for every dose including the latest; no weight-gated duplicate.
- plan — What confirmation does the user see after a delete? → "⭐ Recommended: a new success code `dose_deleted` → "Usunięto dawkę." (Recommended)" — today a delete reports "Zapisano." which is wrong for a delete; follows the `dose_updated` pattern from dose-edit. UI copy only, no clinical content.
- plan — How is "the cycle day follows the new latest dose" proven? → "⭐ Recommended: extend `npm run smoke` to log two doses, delete the latest and check the dashboard now derives from the older one, then delete it and check the empty state (Recommended)" — end-to-end against the real route, query and page; runs in CI's smoke job; no new test framework.
- plan — Deleting a dose id that matches no row (double submit / already deleted) → keep current behaviour (redirect with success) — derived by the agent: the end state the user asked for (dose gone) holds; refusing would show an error for a dose that is already gone. Accepted risk, no change.
- plan — Overdue look after deleting the latest → no new UI — derived by the agent: the existing cycle card already renders overdue/missed states from whatever dose is latest (roadmap risk says show, not hide); the plan only proves it via smoke/manual.
- plan — Does this phase breakdown look right? → "⭐ Recommended: Approve phases (Recommended)" — two phases: copy + label helper with tests and success code; then per-row delete in DoseHistory, dashboard cleanup and smoke.

FOLLOW-UP: S-30 (dose-edit-any, worktree `slice-dose-edit-any`) will also edit `src/components/DoseHistory.astro` and `src/pages/dashboard.astro`; the orchestrator should serialize the two merges (roadmap note).
FOLLOW-UP: `/api/doses` create route and `/api/profile` still redirect with the generic `success=1` ("Zapisano."), which is right for them; not touched here.

## Plan review (2026-10-12)

- plan-review — Triage of F1–F4 (all single-fix, LOW impact) → Fix in plan (Recommended) — each is a precise, narrowly scoped plan edit.
  - F1 smoke id regex could capture the edit form's latest id → plan now says slice from "Historia dawek" first.
  - F2 smoke "Dzień 21" assertion was imprecise (Mounjaro 20 days old is the `missed` branch) → asserts "Dzień 21 od ostatniej dawki" and the pre-delete "Dzień 4 / 7".
  - F3 `doses.ts` does not import `DRUG_LABELS` → import stated in the plan.
  - F4 Button import / `dark:bg-destructive` override of the removed button → made definite in the plan.

NEEDS HUMAN CHECK (browser-only, unticked): 1.4 Polish wording; 2.11 browser at 375 px/desktop, light/dark, focus, no horizontal scroll.

## Re-validation after merging milestone/dose-history (S-30) — 2026-10-12

Lead merged `milestone/dose-history` (incl. S-30 `dose-edit-any`, archived `context/archive/2026-10-12-dose-edit-any/`) into this branch. Plan and brief re-checked against the merged code; scope, phases and gates unchanged. Changes:

- revalidate — Current State: `DoseHistory.astro` is no longer read-only → described S-30's per-row edit `<details>` (`:39-60`), its inline `aria-label` (`:41`), `FOCUS`/`cn()` summary classes, `rowPrefix` and the per-row `name="dose_id"` input from `DoseLogForm.astro:24`.
- revalidate — Current State: added `update.ts:36-53` (any own dose, 0 rows → `dose_invalid`); delete keeps its 0-row success redirect (earlier decision stands: the user's goal, dose gone, holds).
- revalidate — Stale line refs fixed: `doses.ts` history query `:32-39` → `:33-40`; dashboard derivation `:41-75` → `:43-74`; first-dose form `:139` → `:151`; `showPlan` `:76` → `:71`; cycle states `:173-207` → `:181-213`; edit toggle `:215-229` → `:215-235`; sign-out form `:381` → `:380-384`. Verified unchanged: `delete.ts:12-40`/`:39`, `dashboard.astro:358-364` (plan-card delete), `:183-184`, `:404`, `errors.ts:32-46`, `errors.test.ts:138-173`/`:205-218`, `rls_isolation.test.sql:61-62`, `cycle.ts:32`, `doses.ts:18-28`.
- revalidate — Where does the per-row delete sit relative to S-30's edit toggle? → shared `flex flex-wrap` toggle row in each `<li>`: existing edit `<details>` first (unchanged apart from `open:basis-full`), then the delete `<details class="open:basis-full">` — lead asked for delete alongside edit; closed toggles share one line, an opened one takes full width so the edit form keeps its width (no regression); smallest change to S-30 markup.
- revalidate — Delete summary accessible name? → `aria-label` "Usuń: <drug>, <date>" via `doseRowLabel` — follows S-30's decision that 52 identical summaries must be distinguishable; no new wording (reuses `DOSE_DELETE_COPY.toggle` + row label).
- revalidate — Refactor the edit summary's inline `aria-label` onto `doseRowLabel`? → no, leave edit markup text as is — no-regression and smallest scope; hoisting the shared summary class string into one frontmatter constant is kept (rendered classes identical).
- revalidate — Smoke id capture (plan-review F1 fix is now wrong: history rows also hold edit forms with `name="dose_id"`, so ids would be captured twice) → regex anchored on `action="/api/doses/delete"`; plus an assertion of exactly 3 `action="/api/doses/update"` forms (2 rows + cycle card) as the edit no-regression proof — forced by the merged code; no new gate, extends the existing smoke step.
- revalidate — Manual 2.7 / 2.11 wording → 2.7 also checks edit forms per row and that a row edit still returns `success=dose_updated`; 2.11 also checks both toggles side by side and the edit form still opens — lead's "no regression of the edit form"; same rows, same gates.
- revalidate — Plan-review F4 (`dark:bg-destructive` override, `Button` import) → still valid; `Button` is now a new import in `DoseHistory.astro` (it was not imported there).

FOLLOW-UP: `DoseHistory.astro:41` composes the row label inline; once `doseRowLabel` exists the edit `aria-label` could use it (output identical). Not done here to keep S-30's markup untouched.

## Implementation (unattended run)

- implement — Per-phase execution mode → implement in this context — no human to ask; keeps edits visible in-pane (skill option label "Delegate" was Recommended, but the lead asked for a single-run implementation and the plan is small).
- implement — Roadmap status flip to in-progress → skipped — lead forbade staging `context/foundation/roadmap.md`; the orchestrator owns it.
- implement — Phase 1 commit message → approve as proposed (Recommended).
- implement — Lint gate initially failed on untouched files (missing generated Astro types) → ran `npx astro sync` (generates gitignored `.astro/`), lint then clean — environment issue, not a code change.
- implement — Phase 1 gates: npm test 215 passed, lint clean, break-check (label separator `, ` → `-` made 2 doseRowLabel tests fail, restored via git checkout).
- implement — Manual 1.4 (Polish wording) left unticked → needs a native speaker.
- implement — Phase 2 gates → npm test 215 passed, lint clean, astro check 0 errors, build OK, test:db PASS (69 tests); ticked 2.1–2.4, 2.6.
- implement — Phase 2 commit message → approve as proposed (Recommended).
- implement — Live checks (preview, smoke, curl) → skipped by lead decision; no .env/.dev.vars created. 2.5 and 2.7–2.11 left unticked.
- implement — Break-check for Phase 2 → not applicable: no unit test added or changed in this phase (the new smoke steps were not executed).

## NEEDS HUMAN CHECK (unticked)

Note: the smoke test's new steps (log 2 doses, delete newest, delete last) were written but NOT executed.

- 1.4 A native Polish speaker confirms "Usuń", "Usuń dawkę: Ozempic, 5 października 2026" and "Usunięto dawkę." read naturally.
- 2.5 (person with local Supabase): `npx supabase start`, set `.env`/`.dev.vars`, `npm run build && npm run preview`, then `BASE_URL=<preview url> npm run smoke`; all steps must PASS (SUPABASE_SERVICE_ROLE_KEY needed on the server).
- 2.7–2.10 (same setup, curl with a signed-in cookie jar, account without weight):
  - 2.7 log 3 doses on distinct dates; GET /dashboard: each history row has `action="/api/doses/delete"` with its own dose_id and `/api/doses/update` forms = rows + 1; POST delete for the middle dose → cycle card day/drug unchanged, only that row gone; POST `/api/doses/update` on a row → `success=dose_updated`.
  - 2.8 POST delete of the latest dose → cycle card follows next-newest (missed state if old enough, still shown).
  - 2.9 POST delete of the last dose → first-dose form ("Zapisz dawkę") and "Nie masz jeszcze zapisanych dawek.", no error alert.
  - 2.10 sign in as a second account, POST the first account's dose_id to /api/doses/delete → dose still present for the first account.
- 2.11 Browser: at ~375 px and desktop, light and dark: each row shows "Popraw tę dawkę" and "Usuń" side by side when closed; "Usuń" opens the confirm button; "Popraw tę dawkę" still opens its full-width prefilled form; focus visible on both; no horizontal scroll; meal-plan card has no delete button.

FOLLOW-UP: `DoseHistory.astro` edit summary still composes its aria-label inline; could use `doseRowLabel` (identical output).
FOLLOW-UP: roadmap item S-31 not flipped to in-progress/done here (roadmap.md not staged per lead); orchestrator owns it.
FOLLOW-UP: a fresh worktree needs `npx astro sync` before `npm run lint` passes (generated `.astro/` types are gitignored).

## Implementation review (2026-10-12)

- impl-review — Proceed option → "Triage findings now" — unattended run; lead asked for triage.
- impl-review — F1 (WARNING, LOW) smoke `warsawDateDaysAgo` subtracted 24 h multiples from the instant, so a DST change near Warsaw midnight gave a date one day short → Fix now: subtract whole days from the Warsaw date string with UTC date arithmetic. Lead rule: fix LOW-impact warnings.
- impl-review — F2 (WARNING, LOW) delete confirm button inherits `whitespace-nowrap`; "Usuń dawkę: <drug>, <date>" (~380 px) overflows a ~263 px button at 375 px → Fix now: `whitespace-normal` in `className` (merged by `cn()`). Lead rule: fix LOW-impact warnings. Browser confirmation remains 2.11 (NEEDS HUMAN CHECK).
- impl-review — Smoke steps were reviewed statically (never executed): regex, update-form count, cycle-day strings, redirects and the duplicate guard checked against the built chunk and the templates; see reviews/impl-review.md. Still NEEDS HUMAN CHECK 2.5.
- impl-review — Gates after fixes: npm test 215 passed, lint clean, astro check 0 errors, build OK, `node --check scripts/smoke.mjs` OK. Nothing accepted as risk; no OBSERVATIONs, so no lesson recorded.
