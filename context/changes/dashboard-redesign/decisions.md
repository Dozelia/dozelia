# Decisions — dashboard-redesign (S-23)

Unattended run. Each question below was auto-answered with the option the planner marked Recommended, chosen by the autonomy-contract rules: least risk to user data and security, reversible, smallest scope, existing repo patterns, matches roadmap S-23 (MS-02, MS-04) and the binding notes in `context/design/ui-redesign/README.md`.

## Plan

- plan — Complexity assessment and question budget? → MEDIUM, 7 questions — one page, its form, the layout, the style file and 2 shared components change, plus a font dependency and a text-diff harness; there is no data, API or migration change.
- plan — How does the dashboard pick light or dark, now that the design has both and S-21 forced `.dark`? → follow the operating-system preference on the dashboard only: `Layout.astro` gets an optional prop that, when set, adds `dark` to `<html>` from `prefers-color-scheme` with a tiny inline head script (and follows changes) — no toggle, because a toggle needs new wording that the slice may not add; other pages pass nothing and stay as they are; the dark tokens stay in one place (`.dark`).
- plan — Self-host Source Sans 3 or load it from Google Fonts? → self-host with the npm package `@fontsource-variable/source-sans-3` (5.3.1, OFL-1.1), imported once in `Layout.astro` — no third-party request (privacy: a health app; no IP leak to Google), works offline and in local dev, one variable woff2 per subset with `unicode-range` so only latin and latin-ext load for Polish; the cost is one small dependency, which is proportionate. Google Fonts was rejected for the privacy and availability dependency; no font (system stack only) was rejected because the approved design specifies the family.
- plan — The approved layout reorders blocks (header nav at the top, dose form above the cycle card, two columns), but the wording must stay identical to the S-21 baseline in a sequential text diff. Which wins? → keep the DOM and reading order exactly as today, so the strict sequential diff of S-21 still applies; take hierarchy and styling from the design and get the two-column desktop look from CSS grid areas over contiguous DOM groups (before-plan | plan | after-plan) — reordering text would weaken the only automated wording check; the shared site header (brand, nav labels, menu button) needs new words and touches every screen, so it becomes a FOLLOW-UP.
- plan — What does "loading" mean on a server-rendered page with no client fetch? → the pending state after a submit: a small processed `<script>` marks the submitting form busy and disables its buttons, and for the nausea toggle marks the plan region busy and draws skeletons over the protein figure and meal rows at their current size (no layout shift); safety notices are never skeletonised; `pageshow` with `persisted` resets the state — server islands or client fetching were rejected because they change the architecture and break the curl text diff.
- plan — How far may shared `src/components/ui/` components change, given other screens are out of scope? → only additively (new size/variant) or where the dashboard is the only consumer: `alert.tsx` variants are restyled (only the dashboard imports Alert), `button.tsx` gets a new touch-size variant while its defaults and existing variants stay as they are (auth pages render it via `SubmitButton.tsx`); `card.tsx` and `input.tsx` stay as they are and take classes from the call site.
- plan — Which notice gets which treatment? → required disclaimers (`MEAL_PLAN_DISCLAIMER`, `CYCLE_DISCLAIMER`) use the `info` treatment from the design (card surface, info border, info icon, bold heading); the overdue line with its window text, `LONG_GAP_WARNING` and the withheld-protein message use the solid `warning` fill with `--warning-foreground` text and a warning icon; success and error messages use the outlined `success` / `destructive` treatment with an icon — this follows the prototype's `.dz-notice.info/.warn/.ok/.bad` classes and binding note 2.
- plan — How is "wording identical in every state" proven beyond the 5 S-21 states? → a dependency-free capture script in the change folder renders `/dashboard` per state against the local Supabase with a synthetic account, strips tags and `<script>`/`<style>` contents, and writes one `.txt` per state; it runs once before any edit (checked against the archived S-21 baseline for the 5 shared states) and once after, and every state must diff identical — 12 states: the 5 S-21 ones plus weight without dose, dose without weight, due today, overdue, missed with long gap, withheld (low weight), withheld (doctor advised).
- plan — Phase breakdown? → approve 3 phases (baseline harness + tokens + font + theme + component variants; dashboard redesign with all states; guards, docs and verification).

## Plan review (auto-triaged, unattended)

- plan-review — Alert icons as slot children break `has-[>svg]` / `[&>svg]` because Astro wraps slots in `display: contents` `<astro-static-slot>` → apply: `alert.tsx` renders the per-variant lucide icon itself — keeps the page free of slot-icon selectors, smallest change, same visual result.
- plan-review — Existing `destructive` button variant uses `dark:bg-destructive/60`, lowering contrast in dark → apply: override with `dark:bg-destructive` at the delete button's call site instead of editing the shared variant — leaves auth pages untouched.
- plan-review — Base button focus ring is half-strength (`ring-ring/50`) vs the design's full-strength outline → apply: the new `touch` size carries a full-strength outline; all dashboard buttons use it — additive only.
- plan-review — Contrast check missed `primary` on `muted`/`secondary` and the dark destructive fill → apply: pairs added to the Phase 1 script.
- plan-review — Phase 3 grep for `text-warning` in `conventions.md` would fail on the allowed `text-warning-foreground` → apply: regex excludes `-foreground`.
- plan-review — "protein figure from about 420 px" could hide text below it → apply: wraps under the name below 420 px, never hidden.
- plan-review — Manual row 1.9 claimed other pages are "dark cosmic" (only the dashboard forced `dark`) → apply: reworded to "look as before apart from tokens and font".
- plan-review — Phase pause notes conflict with the unattended contract → apply: manual rows stay unticked and go under NEEDS HUMAN CHECK.

## NEEDS HUMAN CHECK

- 1.9 — browser user: OS dark → `/dashboard` loads dark with no light flash; OS light → light; `/` and `/profile` unchanged apart from tokens and font.
- 2.11 — browser user: dashboard vs approved prototype (`context/design/ui-redesign/prototype/Dozelia Dashboard.html#s=<state>&t=<light|dark>&w=360`) at 360 px and desktop, light and dark, states: default, nausea, withheld (low weight, doctor), overdue, long gap, no meals, no dose, long meal names, success, error.
- 2.12 — browser user: hover and focus-visible on every control; tab order follows the DOM.
- 2.13 — browser user: toggle nausea (skeleton, no layout shift, notices readable); submit dose (disabled state); browser back restores an enabled page.
- 2.14 — browser user: long meal names wrap without overflow at 360 px.
- 2.15 — browser user: dark mode warning fills, info notices, accent chip legible.

## FOLLOW-UP

- FOLLOW-UP: Shared site header from the design (brand, navigation, signed-in user, sign out, mobile menu). It needs nav labels the app does not have yet ("Pulpit", "Profil", the tapering-plan name the roadmap S-22 notes leave to the user) and touches every screen; S-24/S-25 or a dedicated slice should add it with user-approved wording.
- FOLLOW-UP: Re-sync the design system to Claude Design (`/design-sync`, README binding note 6) after S-23 merges; it needs an interactive `/design-login` and a fresh `cssEntry` hash (`.design-sync/NOTES.md`), so it cannot run unattended.
- FOLLOW-UP: The new token values and `--font-sans` apply app-wide, so the auth pages, profile, taper and home page pick up the new colours and font before S-24/S-25 redesign them (they still sit on `bg-cosmic`); expected and intentional, checked by those slices.
- FOLLOW-UP: The prototype's client-side date error ("Data dawki nie może być z przyszłości.") and disabled-switch hint have no existing constants; adding them needs user-approved wording. S-23 relies on the browser's native validation (`max`) and the existing error catalogue.

## Implement

- implement — Phase 1 exec mode? → delegate where code is large, gates and commits stay in the orchestrating session — Recommended option.
- implement — Capture harness port: another slice's dev server holds 4321 in a sibling worktree → used `npm run dev -- --port 4331` for this slice (not stopped; not mine).
- implement — States 1–5 of `baseline/before/` are byte-identical to the archived S-21 baseline (same capture day, no date difference).
- implement — `npm run lint` failed on the already-committed S-22 prototype `.jsx` files (`context/design/`, ~600 errors, not shipped code) and would fail on the new capture script → `eslint.config.js`: ignore `context/design/**`, and give `context/changes/*/baseline/*.mjs` the same config as `scripts/**/*.mjs` — smallest change that keeps `npm run lint` green; reversible.
- implement — Phase 1 gates 1.2 and 1.8 (one-off scripts, not committed): all 38 non-chart colour variables in `:root` and `.dark` equal `dozelia-theme.css`; 38 `--color-*` registrations, same as before. Contrast, both themes, all plan pairs: every text pair ≥ 4.5:1 and every UI pair ≥ 3:1 (lowest text pair 5.81:1 primary on secondary, light; lowest UI pair 3.46:1 input on background, light).
- implement — Build contains `source-sans-3-*-wght-normal.*.woff2` (latin, latin-ext among them); `grep fonts.googleapis|fonts.gstatic src dist` finds nothing.
