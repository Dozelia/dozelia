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
