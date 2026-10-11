# Decisions — dashboard-token-contract (S-21)

Unattended run. Each question below was auto-answered with the option the planner marked Recommended, chosen by the autonomy-contract rules: least risk, reversible, smallest scope, existing repo patterns, matches roadmap S-21 and PRD refs MS-03 / MS-05.

## Plan

- plan — Complexity assessment and question budget? → MEDIUM, 6 questions — touches the style file, 4–6 shared components, one page plus its two child components, and adds a new scan module; there is no data model or API change.
- plan — What does "the dashboard" cover for the scan? → `src/pages/dashboard.astro` plus every component and layout it renders: `Layout.astro`, `Banner.astro`, `DoseLogForm.astro` and the `src/components/ui/*` files it imports — "no hard-coded colours left on that screen" includes whatever the screen renders; `Topbar.astro` and `Welcome.astro` are not rendered there and stay out.
- plan — How to keep today's dark look while using tokens? → put the existing `dark` class on the dashboard's root wrapper so the existing `.dark` tokens apply — this reuses the token set already in `global.css`, touches no other page, and keeps the dashboard dark as it is today; the html element and the other pages are unchanged.
- plan — Token values for the new functional colours (error/warning/success/info)? → placeholder values close to today's red/amber/emerald/blue, for light and dark, plus a `*-foreground` text colour for each — the roadmap says the values are placeholders until the S-22 design; neutral factory tokens stay unchanged.
- plan — Which shared components to add from the shadcn registry? → `card`, `alert` and `input` via `npx shadcn@latest add`; reuse the existing `button`. Native radio buttons and the nausea checkbox stay native (token-styled) — the shadcn radio-group and checkbox are Radix React widgets that need hydration, while the dashboard forms are plain server-posted forms with an inline `onchange` submit; switching them would change behaviour, not just colours.
- plan — Form of the hard-coded-colour scan? → a pure `src/lib/color-scan.ts` module with unit tests plus a `color-scan.repo.test.ts` scoped to the dashboard files, mirroring the existing `copy-scan.ts` / `copy-scan.repo.test.ts` pattern — it runs in `npm test` (already in CI) and S-26 later widens the file list to every screen.
- plan — Add the UI rule to the agent instructions file in this slice? → yes, a 2–3 sentence rule in `CLAUDE.md` (AGENTS.md is a symlink to it) outside the `10x-cli` markers — MS-05 is a PRD ref of S-21 and the roadmap says S-21 turns the style file into a contract later agent sessions follow.
- plan — Phase breakdown? → approve 3 phases (token contract + components, colour scan, dashboard rewiring + gate + rule).

## FOLLOW-UP

- FOLLOW-UP: `bg-cosmic` (hex gradient in `src/styles/global.css`) is still used by 7 other pages and `Welcome.astro`; S-23/S-24/S-25 remove it as they redesign those screens, and S-26 can delete the utility.
- FOLLOW-UP: `Topbar.astro` and `Welcome.astro` keep their purple/blue literals — they are not rendered on the dashboard; S-24 covers them.
- FOLLOW-UP: `src/components/ui/button.tsx` destructive variant uses `text-white`; this slice swaps it to a token because the dashboard renders it. Other shadcn components added later may bring similar literals — the S-26 scan should cover `src/components/ui/` too.

## Plan review

- plan-review — Triage of F1–F5 (all single-fix) → applied "Fix in plan" for each — all are low-risk, narrowly scoped edits to plan.md; no judgment calls with two options.
- plan-review — F1 Alert text would collapse in the zero-width grid column → plan now requires `AlertDescription` wrapping — the shadcn new-york grid is `grid-cols-[0_1fr]` with text in `col-start-2`.
- plan-review — F2 semantics of `*-foreground` tokens undefined (and Banner needs legible base colour on light tint) → defined: base = text/border/tint, foreground = text on solid fill; light-mode legibility required — removes a guess for the implementer.
- plan-review — F3 baseline files committed with a real test email → synthetic address plus `<EMAIL>` redaction — avoids PII in repo artifacts.
- plan-review — F4 wrong line ref for `bg-cosmic` (126-128) → corrected to `global.css:113`.
- plan-review — F5 scan could match partial class names → added whole-token negative cases.

## Implement

- implement — Phase 1 exec mode → Delegate to a subagent (Recommended) — autonomy contract picks the Recommended option; later phases carry the same mode.
- implement — roadmap.md already had uncommitted edits (S-21 → planning), so the in-progress flip stays in the working tree, not staged in phase commits.
- implement — Phases 1 and 2 are independent (disjoint files), so both were delegated in parallel; committed separately.
- implement — Phase 1 gate: first `npm run lint` showed 22 errors (unresolved import.meta types before `astro check` generated types); rerun after astro check/build is clean.
- implement — Manual pause notes overridden by the autonomy contract; commits proceed after automated gates.

## NEEDS HUMAN CHECK

- 1.6 (browser user): `npm run dev`, open `/dashboard` and `/`; confirm both look unchanged (nothing uses the new tokens yet; only global.css, button.tsx destructive text colour and new unused ui files changed).
- implement — Phase 3 exec mode → Delegate to a subagent (Recommended) — same mode carried forward; gates, baseline diff and commits ran here.
- implement — dev server: `astro dev` daemonizes on :4322 (4321 was taken); one stale Vite dep cache 500 (`@radix-ui_react-slot` optimize-deps) after the build ran concurrently; fixed by restarting the dev server.
- implement — Baseline/after capture used synthetic accounts `baseline-<ts>@example.com` on LOCAL Supabase, deleted via `/api/account/delete` after each run (`/?deleted=1` returned).

## Verification evidence

- 3.8 ticked: stripped `/dashboard` text, 5 states (no weight/no dose; weight+dose; `?nausea=1`; `?success=1`; `?error=save_failed`), identical before vs after (`diff` SAME ×5) against `baseline/*.txt`.
- 3.9 ticked: after-HTML contains `data-slot="card"` (3), `data-slot="alert"` (1), `data-slot="input"` (1), `data-slot="button"` (3) and exactly one `role="note"` as before (weight+dose state).
- 3.6 ticked: temporary `text-red-500` on dashboard.astro made `color-scan.repo.test.ts` fail (`dashboard.astro:291 text-red-500`); reverted (file identical to pre-break copy).
- 3.7 ticked: UI rule at CLAUDE.md:51, BEGIN marker at :65.

## NEEDS HUMAN CHECK (browser user)

- 3.10: open `/dashboard` signed in (weight set, dose logged) at `npm run dev`. Check: still a dark single-column card; the three notices (meal-plan disclaimer; cycle disclaimer when dose overdue/missed; withheld protein note) look like warning-tinted boxes; `?success=1` and `?error=save_failed` messages visibly distinct; the "Usuń tę dawkę" button reads as destructive; Alert text colour overrides and the nested card tint (`bg-muted/30`) look right.
- 3.11: tick "Mam dziś nudności" → page reloads with filtered meals; log a dose via the form; delete the dose with "Usuń tę dawkę".
- 3.12: sign up, delete the account via profile, land on `/?deleted=1`; read the info Banner (now `color-mix` of `--info` with `--background`/`--foreground`, light tokens) — text must be legible.
- 1.6: open `/dashboard` and `/` before/after S-21 — `/` (and its Banner) should look unchanged apart from the info banner colours.

## FOLLOW-UP

- FOLLOW-UP: `alert.tsx`/`card.tsx`/`input.tsx` from shadcn initially imported `cn` from a bogus npm package `cn`; imports were rewritten to `@/lib/utils` and the stray dependency removed. `node_modules/cn` may linger locally (harmless).

## Impl review

- impl-review — Triage of F1–F3 → F1, F2 fixed (WARNING, LOW impact); F3 skipped (OBSERVATION, class not in lessons.md or other reviews) — per triage rule; no accept-as-risk items.
- impl-review — F1 fix: repo test now asserts every ui import in the gated files is in `DASHBOARD_FILES`. F2 fix: `color-scan.ts` flags named CSS colours in style regions, with unit tests.
- impl-review — Manual rows 1.6, 3.10–3.12 remain unticked; see NEEDS HUMAN CHECK above (browser-only).
