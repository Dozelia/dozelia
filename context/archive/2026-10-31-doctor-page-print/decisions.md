# Decisions — doctor-page-print (S-51)

Unattended run. Questions the skills would have asked were answered with the "(Recommended)" option, or, without one, by least risk / reversible / smallest scope / existing repo pattern.

## Orchestrator decisions (taken before planning)

- plan — Scope → `/shared/[token]` screen view (ok, not-found/expired, too-many-requests, service-unavailable) and the print view of the summary (`/summary` and `/shared/[token]`); S-50 owns the created-link page — orchestrator slice notes.
- plan — Frozen surfaces → no change to the `shared_summary` database function, migrations, the rate limiter, the share/revoke routes, `AppShell.astro`, `src/lib/navigation.ts` or its tokens; wording frozen, proved by a before/after text capture — orchestrator slice notes.
- plan — Dev/preview port → 4381 only; local Supabase at 127.0.0.1:54321 is shared, never started/stopped/reset — orchestrator environment note.

## Auto-answered planning questions

- plan — Complexity assessment / question budget → LOW–MEDIUM, recommended budget (Recommended) — two pages, one shared component and a print stylesheet; no data, API, auth or wording change.
- plan — Brand line above the doctor page heading (README decision 4) → nothing to remove: `src/pages/shared/[token].astro` renders no brand line today (grep: no "Dozelia" in the page); none is added — the lead's rule is "remove only if the app has one".
- plan — Print brand line from the prototype print sheet (`.brandp`: "Dozelia" + "Wygenerowano") → not added — it would add text to the printed page in a wording-frozen slice and duplicate the existing "Wygenerowano" line; README decision 4 removed the brand line from the doctor page.
- plan — What "print view" means in the app → print stylesheet only: `window.print()` from the existing "Drukuj" buttons prints the page with a `.paper` scope (dark on white whatever the theme, mid-grey rules, sections as plain blocks with a rule under the heading, disclaimer as a bordered note) — the app has no print-preview screen; adding one would be new behaviour and need the prototype's new print-bar string ("Widok wydruku (A4)…"), which is not approved. Smallest scope, no new strings.
- plan — `--elevation` "for the sheet on screen" → not used: with no on-screen print preview there is no sheet on screen. Recorded as FOLLOW-UP.
- plan — Where the `.paper` token re-declaration lives → `src/styles/global.css` inside `@media print`, re-declaring only existing token names with the `tokens.md` values; applied by a `paper` class on the page wrapper of `/summary` and `/shared/[token]` — tokens stay in the one stylesheet the colour scan trusts; views keep using token utilities only.
- plan — Page breaks → `break-after: avoid` on section headings and `break-inside: avoid` on each row, instead of the prototype's `break-inside: avoid` on whole sections — a whole-section rule is ignored for sections longer than a page (the dose list can hold up to the history cap), rows never split either way.
- plan — Shared page meta box ("Link ważny do", "Wygenerowano", "Drukuj") → keep one block per row with the label and its colon ("Link ważny do: <date>") styled as label/value columns, instead of the prototype's `<dt>`/`<dd>` without colons — keeps every captured text line byte-identical; the order follows the prototype (expiry first, then generated date; meta box before the disclaimer).
- plan — Shared page not-found / too-many-requests / unavailable bodies → `Alert` notices with icons as in the prototype: not-found `info` without `role="alert"`, too-many-requests `warning` (solid fill, icon) and unavailable `destructive`, both `role="alert"`; headings and bodies unchanged — follows the prototype and the colour rule for `warning`.
- plan — Too-many-requests capture → capture it last in the harness (31 anonymous GETs within 60 s on a fresh dev server) — the local workerd rate limiter simulates the `SHARE_RATE_LIMITER` binding (limit 30/60 s); it must run after every other shared-page state.
- plan — Service-unavailable capture → not captured live (it needs the database or the limiter binding to fail, and the shared local Supabase must not be stopped); proved by the repo test pinning the `MESSAGES.unavailable` mapping to `SHARED_SUMMARY_COPY.heading`/`unavailableBody` and status 503 — least risk to the shared environment.
- plan — Phase breakdown → approve the 3 proposed phases (Recommended).

## NEEDS HUMAN CHECK

- 2.5 — Browser user: print preview of `/summary` (light and dark OS/app theme): dark text on white, mid-grey row dividers, a 1.5 px rule under each section heading, disclaimer in a square 1.5 px bordered note, no shell/buttons/share column. Also check html/body background with "Background graphics" on (plan-review F2, accepted risk).
- 2.6 — Browser user: dark OS mode, open `/shared/<token>`, print preview: same sheet, meta box printed, no "Drukuj" button.
- 2.7 — Browser user: greyscale print preview: section rules and disclaimer border stay visible.
- 3.6 — Browser user: `/shared/<token>` at 360 px and desktop, light and dark: meta box (expiry, generated date, printer-icon "Drukuj"), disclaimer, three section cards; no horizontal scroll.
- 3.7 — Browser user: `/shared/bad` (info notice), the rate-limited page after ~30 quick reloads (solid warning notice with icon) and the 503 page (destructive notice; not reachable locally) at 360 px, light and dark.
- 3.8 — Screen-reader user: not-found page does not announce an alert; the 429 page does (HTML-verified: not-found has no `role="alert"`, 429 has one).

## FOLLOW-UP

- FOLLOW-UP: an on-screen A4 print preview (prototype `R2Print`: desk background, sheet with `--elevation`, print bar "Widok wydruku (A4). Wydruk zawsze jest czarno-biały, niezależnie od motywu.") is not built; it needs a user-approved new string and a decision on how "Drukuj" reaches it.

## Plan review (10x-plan-review)

- plan-review — Triage mode after report → Triage findings (Recommended) — apply fixes directly.
- plan-review — F1 (dark: test contradicts summary.astro:209) → Fix in plan — scope test to one allow-listed `dark:` in summary.astro.
- plan-review — F2 (html/body background with "Background graphics" on) → Accept risk — default print omits backgrounds; add to the human print-preview check.

## Implementation (10x-implement)

- implement — Phase exec mode → implement in this context — a small CSS/class slice; the Recommended delegation would cost a full re-read of every file for little saving, and the orchestrator is not watching either way.
- implement — Roadmap S-51 was already dirty (orchestrator set `planning`) → flipped to `in-progress` in the working tree, NOT staged (skill rule: pre-existing uncommitted edits).
- implement — Dirty-path / commit-message prompts → "Continue — stage only the planned set" and "Approve as proposed" (Recommended).
- implement — `.dev.vars` missing → copied from a sibling worktree's gitignored `.dev.vars` (same local Supabase); values not printed.
- Phase 1 — before capture: 2026-11-01 (Europe/Warsaw), `git status --short src/` empty at capture time, dev server on 4381. 6 states captured; shared-limited 429 + `Retry-After: 60`; shared-revoked and shared-not-found 404; all synthetic accounts deleted (exit 0).
- Phase 1 — `not-found`/`limited` use the malformed token `/shared/bad` (cheap, no RPC).
- Phase 2 — gates: npm test (445), lint, astro check (0 errors), build all green; built CSS has `@media print{.paper{…}}` and `@page{margin:16mm}`. Deliberate break (`--foreground` weakened in global.css) turned "prints ink on white" red; restored via git checkout.

## Phase 3 — before/after proof (baseline/before vs baseline/after, 6 states)

- Status codes and `.headers.txt` identical for all shared states (200/404/404/404/429 with `Retry-After: 60`; `noindex, nofollow`, `no-store`, `no-referrer`).
- `<main>` and `<body>` text compared as sorted lines: identical for `summary`, `shared-revoked`, `shared-not-found`, `shared-limited`. Only difference: clock-minute line "Link ważny do: 8 listopada 2026 00:03" → "… 00:07" in `shared` and `shared-empty` (expiry = capture time + 7 days).
- By design (line order on `shared` / `shared-empty`): meta box before the disclaimer; expiry line before "Wygenerowano".
- `shared` HTML: no "Główna nawigacja", e-mail or "Dozelia"; not-found HTML has no `role="alert"`; 429 HTML has it.
- 503 state not captured live (see planning decision); pinned by repo test (`MESSAGES.unavailable` → `heading` + `unavailableBody`, status 503).
- Design choice: the meta box holds both label/value rows and the "Drukuj" button in one bordered flex row (as the prototype `.sh-meta`).
- Deliberate break (429 → 428) turned the "answers 404, 429 …" test red; restored via git checkout.
- 3.5 smoke: all share/print-related steps pass; 2 steps FAIL — "timeline lists doses and the nausea day" and "timeline lists the weight entry" (`scripts/smoke.mjs:214-225, :394` still expect pre-S-48 timeline markup "Dawka: Mounjaro", "Dzień z nudnościami", "Waga: 82,5 kg"; `src/pages/timeline.astro` is untouched by this slice). Row 3.5 left UNTICKED.
- Note: running `npm run build` while the dev server is up corrupts Vite's dep cache (500s); dev server was restarted with `--force` afterwards.

FOLLOW-UP: `scripts/smoke.mjs` timeline assertions (lines ~214-225 and ~394) are stale since S-48 (weight-timeline-r2); update to the new timeline markup in a separate slice.

## Implementation review (10x-impl-review)

- impl-review — Proceed after report → Triage findings now (lead's triage rule) — report at `reviews/impl-review.md`, verdict APPROVED (0 critical, 1 warning, 2 observations).
- impl-review — F1 WARNING/LOW (success/destructive status notices print on the sheet with unscoped `--success`/`--destructive`) → Fix now — `print:hidden` via `className` on both notices in `summary.astro`, pinned by a repo test.
- impl-review — F2 OBSERVATION (wrapper class order not prettier-sorted) → Skip — no matching class in lessons.md or another slice's review.
- impl-review — F3 OBSERVATION (`@page` margin is global) → Skip — as planned; no matching class in lessons.md or another slice's review.
- impl-review — Gates re-run after the fix: `npm test` 450 passed, `npm run lint` 0 errors, `npx astro check` 0 errors, `npm run build` ok (built CSS has the `.paper` print block and `@page{margin:16mm}`).
- impl-review — Smoke (`BASE_URL=http://localhost:4381 npm run smoke`, dev server on 4381 restarted with `--force` after the build): all steps pass except the two known S-48 timeline steps (handled by the orchestrator, not counted against this slice); row 3.5 stays unticked. Dev server stopped afterwards.
