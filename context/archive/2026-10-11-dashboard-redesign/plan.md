# Dashboard Redesign Implementation Plan

## Overview

Roadmap slice S-23 (milestone M-6 ui-redesign, PRD refs MS-02 and MS-04). The dashboard is rebuilt in the user-approved "sea teal on warm paper" design from S-22 (`context/design/ui-redesign/`). The approved token values replace the S-21 placeholders under the existing token names, in light and dark. Source Sans 3 is self-hosted. The dashboard handles default, hover, focus-visible, disabled, error, empty and loading states, plus nausea on, protein withheld, overdue dose and very long meal names, at 360 px and on desktop, with touch targets of at least 44 px. Every safety notice stays visible in every state. The wording stays exactly as it is today, which a before/after text diff proves.

## Current State Analysis

- `src/styles/global.css:6-89` holds the neutral factory tokens plus the S-21 placeholder functional colours (`:23`, `:65` comments). `@theme inline` (`:91-134`) already derives `--radius-sm/md/lg/xl` from `--radius` (0.625rem): 6, 8, 10 and 14 px, which are exactly the design's values. There is no `--radius-pill` and no `--font-sans`.
- `src/pages/dashboard.astro` (308 lines) is a single dark card: the root wrapper forces `dark` (`:107`). DOM order: h1 and greeting, success/error Alerts (`:114-123`), weight prompt, first-dose `DoseLogForm` (`:135`), cycle Card (`:137-185`), plan block (`:187-287`: meal-plan disclaimer, protein Card, nausea checkbox form, phase label and meals, withheld Alert, delete-dose form), repeat `DoseLogForm` (`:289`), profile and taper links and sign-out (`:291-305`).
- `text-warning` is used for the overdue line (`dashboard.astro:156`) and the long-gap warning (`:174`). The `warning` Alert variant is a tint with warning-coloured text (`src/components/ui/alert.tsx:14`) and is used by the cycle disclaimer, the meal-plan disclaimer and the withheld message (`dashboard.astro:176,189,275`). `.design-sync/conventions.md:16` teaches `text-warning` and warning tints. `Banner.astro:32-36` draws its unused `warning` variant as warning-tinted text.
- `src/components/DoseLogForm.astro` uses native radios at `size-4` (no 44 px target), a shadcn `Input` and an outline `Button`.
- `Alert` is imported only by `dashboard.astro`; `Button` is also rendered on the auth pages through `src/components/auth/SubmitButton.tsx`.
- `src/lib/color-scan.repo.test.ts` gates `DASHBOARD_FILES` and asserts that every `@/components/ui/*` import in those files is listed.
- Required wording is pinned as constants: `CYCLE_DISCLAIMER`, `LONG_GAP_WARNING` (`src/lib/services/cycle.ts:7-13`), `MEAL_PLAN_DISCLAIMER` (`mealplan.ts:16`), `PROTEIN_RULE`, `PROTEIN_GUARD`, `PROTEIN_CARD_NOTES`, `PROTEIN_OPT_OUT` (`protein.ts`).
- The S-21 text baseline for 5 states is in `context/archive/2026-10-11-dashboard-token-contract/baseline/*.txt` (tags stripped, whitespace collapsed, email replaced by `<EMAIL>`). It contains a date ("niedz., 18 paź") that depends on the capture day.
- `lucide-react` is already a dependency. Local Supabase has `enable_confirmations = false`, so a synthetic account can sign up and sign in at once, as `scripts/smoke.mjs` does.

## Desired End State

- `global.css` carries the approved oklch values from `prototype/dozelia-theme.css` for every existing colour token in `:root` and `.dark` (including `--sidebar-*` aliases; `--chart-*` untouched), plus `--radius-pill` and `--font-sans`. No new colour token. The placeholder comments are gone.
- Source Sans 3 is served from the app's own assets; no request goes to a third-party font host.
- The dashboard follows the operating-system light/dark preference and looks like the approved prototype in hierarchy and styling, in one column at 360 px and two columns from the `md` breakpoint.
- `--warning` is used only as a solid fill with `--warning-foreground` text, always with an icon and a text label. No `text-warning` and no warning tint remain in `src/`, and the dashboard repo test fails if one comes back.
- The stripped `/dashboard` text is identical before and after in all 12 captured states.
- `.design-sync/conventions.md` and the UI rule in `CLAUDE.md` teach the warning-fill rule.

### Key Discoveries:

- `global.css:4` `@custom-variant dark (&:is(.dark *))`: a `dark` class on `<html>` switches the whole page; doing it from the Layout keeps body background and overscroll dark too.
- `global.css:92-95`: the derived radius scale already equals the design; only `--radius-pill` is new.
- `@theme inline` emits `--x: var(--x)` for its entries, so `--font-sans` must be declared in a plain `@theme` block (a literal value), not in `@theme inline` referencing a `:root` variable of the same name, which would be circular.
- `color-scan.repo.test.ts` last test: any new `@/components/ui/*` import in a gated file must be added to `DASHBOARD_FILES`.
- `dashboard.astro:241`: the nausea checkbox submits with an inline `onchange="this.form.requestSubmit()"`; the page reload is the only "loading" moment the dashboard has.

## What We're NOT Doing

- No change to wording, its order, conditions or links. No new user-facing strings anywhere, including `aria-label`, `title` and screen-reader-only text. No words from the prototype.
- No shared site header, mobile menu or brand mark (FOLLOW-UP in `decisions.md`). The existing h1, greeting, links and sign-out stay where they are in the DOM.
- No theme toggle. No client-side date validation message.
- No other screens (S-24, S-25) beyond the unavoidable app-wide effect of the token values and font. `bg-cosmic` stays in `global.css` for the other pages.
- No widening of the colour scan to other files (S-26). The only new scan assertion is the warning rule on the existing dashboard file set.
- No change to default sizes or existing variants of `button.tsx`, and no change to `card.tsx` or `input.tsx`.
- No server islands, client data fetching, or API/database changes. No visual-regression tooling. No Claude Design re-sync (FOLLOW-UP).

## Implementation Approach

First build a text-capture harness and record the "before" text for 12 states, so wording is checked by a diff, not by eye. Then map the tokens, add the font and the system theme switch, and restyle the shared Alert variants: the base the page is drawn on. Then rebuild the dashboard markup on that base in its current DOM order, including the states and the pending/skeleton script, and capture "after". Last, add the warning guard and fix the docs. Each phase leaves `npm run lint`, `npm test`, `npx astro check` and `npm run build` green.

## Critical Implementation Details

- **Capture before editing**: Phase 1 step 1 runs before any source edit. The "before" text comes from today's code on the same day as the "after" capture, so date strings match. The 5 states shared with S-21 are also compared with the archived baseline; a difference only in the capture-day date is acceptable and is noted in `decisions.md`.
- **DOM order is load-bearing**: the sequential text diff passes only if no text node moves. Group contiguous DOM into three wrappers (before-plan, plan, after-plan) and place them with grid areas (`"a b" "c b"` from `md`). Do not reorder elements to match the prototype.
- **Static React and Astro slots**: Card, Alert, Button and lucide icons render statically in `.astro` (no `client:`). Spacing between slotted children must come from `gap-*` on the parent, because Astro wraps them in `<astro-static-slot>` (S-21 finding). Keep all Alert text inside `AlertDescription`.
- **Theme script placement**: the dark-class script must be `is:inline` in `<head>` so it runs before first paint (no light flash on a dark system). Astro's processed `<script>` is deferred and would flash.
- **Skeleton scope**: skeleton styles apply only to elements explicitly marked for it (protein figure, meal rows) inside a busy plan region. Notices keep their text and colours while busy.

## Phase 1: Baseline harness, tokens, font, theme and component variants

### Overview

Record the "before" text, then put the approved design system in place: token values, font, system light/dark on the dashboard, and the restyled Alert and new Button size. The dashboard markup is not restructured yet.

### Changes Required:

#### 1. Text-capture harness and "before" baseline (before any source edit)

**File**: `context/changes/dashboard-redesign/baseline/capture.mjs` (new), `context/changes/dashboard-redesign/baseline/before/*.txt` (new)

**Intent**: Render `/dashboard` in every state the slice must keep and store its plain text, so that "wording identical" is a diff. Dependency-free, modelled on `scripts/smoke.mjs` (cookie jar, `Origin` header, form posts).

**Contract**: `BASE_URL=<local dev or preview URL> node context/changes/dashboard-redesign/baseline/capture.mjs <out-dir>`. Against the local Supabase only (127.0.0.1:54321, already running; never hosted credentials; never `supabase start/stop/reset`). It signs up a synthetic account (`capture-<timestamp>@example.com`), drives each state through the app's own API routes (`/api/profile`, `/api/doses`, `/api/doses/delete`), fetches `/dashboard` (with `?nausea=1`, `?success=1`, `?error=save_failed` where needed), removes `<script>` and `<style>` elements with their contents, strips tags, collapses whitespace, replaces the account email with `<EMAIL>`, writes `<n>-<state>.txt`, and finally deletes the account via `/api/account/delete` (confirm `DELETE`). States: `1-no-weight-no-dose`, `2-weight-dose`, `3-nausea`, `4-success`, `5-error` (same set-up as S-21: weight 82.5, Ozempic dosed today), `6-weight-no-dose`, `7-dose-no-weight`, `8-due-today` (dose 7 days ago), `9-overdue` (dose 9 days ago), `10-missed-long-gap` (dose 30 days ago), `11-withheld-low-weight` (weight 45), `12-withheld-doctor` (`doctor_advised_different_protein` on). Dates are computed from Europe/Warsaw "today" (lesson: `todayInWarsaw`). If the app's profile API cannot express a state, record it in `decisions.md` rather than writing to the database. Run it once on the unmodified code into `before/`; diff states 1–5 against `context/archive/2026-10-11-dashboard-token-contract/baseline/`.

#### 2. Approved token values, radius and font tokens

**File**: `src/styles/global.css`

**Intent**: Replace the factory and placeholder values with the approved design under the same names, so every token-drawn surface takes the new look.

**Contract**: Every colour variable in `:root` and `.dark` takes the value from `context/design/ui-redesign/prototype/dozelia-theme.css` (same names; `--sidebar-*` as aliased there; `--chart-*` untouched). `--radius` stays 0.625rem. Remove the two "Placeholder functional colours" comments. Add `--radius-pill: 999px` to `@theme inline` (gives `rounded-pill`). Add a plain `@theme` block with `--font-sans: "Source Sans 3 Variable", "Noto Sans", "Segoe UI", system-ui, sans-serif` (use the family name the installed package actually declares). No new colour token; `@theme inline` colour registrations unchanged.

#### 3. Self-hosted font

**File**: `package.json`, `package-lock.json`, `src/layouts/Layout.astro`

**Intent**: Serve Source Sans 3 from the app's own assets (decision in `decisions.md`: privacy, offline, proportionate cost).

**Contract**: `npm install @fontsource-variable/source-sans-3` (OFL-1.1, 5.3.x). Import it once in `Layout.astro` frontmatter next to `global.css`. If npm cannot reach the registry, stop and report it; do not fall back to Google Fonts.

#### 4. System light/dark on the dashboard

**File**: `src/layouts/Layout.astro`, `src/pages/dashboard.astro`

**Intent**: Let the dashboard follow the operating-system theme without affecting other pages, and drop the forced `dark` wrapper.

**Contract**: `Layout` gets an optional prop (for example `colorScheme?: "system"`). When set, the `<head>` gets `<meta name="color-scheme" content="light dark">` and an `is:inline` script that toggles `dark` on `document.documentElement` from `matchMedia("(prefers-color-scheme: dark)")` and on its `change` event. Pages that pass nothing render exactly as today. `dashboard.astro` passes the prop and removes `dark` from its root wrapper. The script contains no colour literal and no user-facing text.

#### 5. Shared component variants

**File**: `src/components/ui/alert.tsx`, `src/components/ui/button.tsx`, `src/components/Banner.astro`

**Intent**: Give the shared pieces the design's notice and control treatments, without moving other screens.

**Contract**:

- `alert.tsx` (dashboard is its only consumer): base radius `rounded-lg`, padding about 14/16 px, 15 px text, icon column for a 20–22 px icon. `warning`: solid `bg-warning text-warning-foreground` with a `border-warning-foreground` border, description text in `text-warning-foreground`, icon `currentColor`. The icon is rendered by `alert.tsx` itself, one lucide icon per variant (`warning` triangle-alert, `info` info, `success` circle-check, `destructive` circle-alert), `aria-hidden`, 20–22 px, in its own grid cell. The `.astro` page never passes an icon as a slot child: Astro wraps slotted children in `<astro-static-slot>` (`display: contents`), so the `has-[>svg]` and `[&>svg]` direct-child selectors would stop matching. Text inside a `warning` Alert, including the overdue window text, uses `text-warning-foreground` and never `text-muted-foreground`. `info`: `bg-card text-card-foreground` with `border-info`, icon `text-info`. `success`: `bg-card` with `border-success`, icon `text-success`. `destructive`: `bg-card text-card-foreground` with `border-destructive`, icon `text-destructive`. `default` unchanged. No `text-warning` and no `*-warning/<opacity>` tint anywhere.
- `button.tsx`: add one size (for example `touch`: at least 48 px high, 17 px semibold text, `rounded-md`, and a full-strength `--ring` focus outline: `focus-visible:ring-0 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring`, because the base `ring-ring/50` is a half-strength ring) and a disabled treatment scoped to that size (muted fill, `text-muted-foreground`, dashed `border-input`, `opacity-100`, `cursor-not-allowed`), per `prototype/dashboard.css` `.dz-btn` and `.dz-btn[disabled]`. Existing sizes, variants and defaults unchanged.
- `Banner.astro`: the unused `warning` variant becomes a solid `--warning` fill with `--warning-foreground` text (it is in `DASHBOARD_FILES`). `info` and `error` unchanged.

### Success Criteria:

#### Automated Verification:

- "Before" text captured for all 12 states in `baseline/before/`, and states 1–5 match the archived S-21 baseline (any capture-day date difference recorded in `decisions.md`)
- Every colour variable in `:root` and `.dark` of `global.css` equals `prototype/dozelia-theme.css` (script compares the two; `--chart-*` excluded), and no new `--color-*` registration was added
- Lint passes: `npm run lint`
- Unit tests pass, including the dashboard colour gate: `npm test`
- Type check passes: `npx astro check`
- Build passes, and the built client assets contain the Source Sans 3 woff2 files: `npm run build`
- No third-party font host in source or build output: `grep -r "fonts.googleapis\|fonts.gstatic" src dist` finds nothing
- Token contrast holds in both themes, computed by a one-off script from the oklch values (evidence in `decisions.md`): text pairs at least 4.5:1 (foreground/background, card-foreground/card, muted-foreground on muted, card and background, primary on card, primary-foreground/primary, secondary-foreground/secondary, primary on muted and on secondary (protein figure, phase label), accent-foreground/accent, warning-foreground/warning, destructive-foreground on destructive in the dark theme (the delete button), destructive on card, success-, info- and destructive-foreground on their fills), and `input`, `ring`, `info`, `success` and `destructive` against card and background at least 3:1

#### Manual Verification:

- In a browser with the OS set to dark, `/dashboard` loads dark with no light flash; set to light, it loads light; `/` and `/profile` look as before apart from the new token colours and font (they do not follow the OS theme)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 2: Dashboard in the approved design, all states

### Overview

Rebuild the dashboard and its dose form on the new base, in today's DOM order, with every required state. Capture "after" and diff it against "before".

### Changes Required:

#### 1. Dashboard page

**File**: `src/pages/dashboard.astro`

**Intent**: Take layout, hierarchy and styling from `prototype/app.jsx` and `prototype/dashboard.css`; keep every text node, condition, link and its order.

**Contract**:

- **Layout**: page surface `bg-background text-foreground`, `font-sans`, 17 px body text. Content max width about 1120 px, 16 px gutters at 360 px, no horizontal scroll. Three contiguous wrappers in DOM order: before-plan (h1, greeting, messages, weight prompt, first-dose form, cycle card), plan block (only when `showPlan`), after-plan (repeat dose form, links, sign-out). From `md`: grid columns about 5fr/7fr with areas `"a b" "c b"`; without a plan block everything stays in one column. Type scale from `tokens.md` (h1 24/700, h2-size 20/650, stats 32/700, protein figure 48/700, labels 15 px).
- **Cards**: the cycle card, the plan block and the dose form use `Card` with `rounded-xl`, 20 px padding, a 1 px `border-border` and no shadow (flat surfaces).
- **Cycle card**: drug label and "Dzień X / Y" as stats with `tabular-nums`. In `on_track`, a decorative day bar of `cycleLengthDays` segments (`aria-hidden`, past days `bg-primary`, today `bg-primary` with an `outline-accent` ring, future `bg-border`, `rounded-pill`). The "Termin następnej dawki: …" line is the accent chip (`bg-accent text-accent-foreground`, `rounded-pill`, clock icon). Overdue: the "Opóźnienie: …" line plus its window text sit in a `warning` Alert with a warning icon, the "Opóźnienie" line bold as its label. `LONG_GAP_WARNING`: a `warning` Alert with icon. Missed-dose guidance stays plain muted text. `CYCLE_DISCLAIMER`: `info` Alert with an info icon, `role="note"`, bold heading. Overdue and long-gap Alerts pass `role={undefined}` (they had no role before).
- **Plan block**: `MEAL_PLAN_DISCLAIMER` as `info` Alert with icon, `role="note"`. The protein box uses `bg-muted` (`bg-card` when nausea is on), `rounded-lg`, the grams figure in `text-primary` at 48 px with the unit smaller; the "g" must stay in the same text node sequence with no added whitespace (`99g` in the stripped text). Rule, cap note, source links, RDA comparison and notes stay muted 15 px text in their current order. The nausea checkbox stays a native checkbox with the inline `onchange` submit and its label text, styled as the design's switch row: full-width label, at least 64 px high, `rounded-xl`, 2 px `border-input`, `hover:border-primary`, checked state `bg-secondary text-secondary-foreground border-primary`, a visible 24 px control (`accent-primary`). Nausea on: the plan block takes the calm treatment (`bg-secondary text-secondary-foreground border-primary/35`), same layout. The phase label stays `text-primary` semibold. Meal rows: `rounded-lg` bordered rows, at least 64 px, name semibold with `break-words` and `hyphens-auto` (page `lang="pl"`), the "— N g białka" span shown as the right-hand protein figure in `text-primary` from about 420 px and below that width wrapped under the name in the same style, description muted below; no text is hidden at any width (no `hidden`, `sr-only` or `max-*:hidden` on any text) and none is moved. The empty-meals sentence uses the design's empty box (dashed `border-input`, `rounded-lg`, card surface). The withheld message is a `warning` Alert with icon, `role="note"`. The delete-dose button uses the `destructive` variant at the touch size with `dark:bg-destructive` added through `className`, because the existing variant's `dark:bg-destructive/60` would lower the contrast of `--destructive-foreground` in dark mode (variant itself unchanged). Every dashboard button (dose submit, delete, sign-out) uses the `touch` size.
- **Messages**: "Zapisano." in a `success` Alert with a check icon; the error text in a `destructive` Alert with an alert icon; both keep `role={undefined}`.
- **Weight prompt and links**: the weight prompt is the design's empty-state box with the `profilu` link. "Edytuj profil" and "Plan zakończenia terapii" become nav-style links (inline-flex, at least 44 px high, `rounded-md`, `hover:bg-secondary hover:text-secondary-foreground`). Sign-out is an outline `Button` at least 44 px high.
- **Focus and hover**: every interactive element (links, buttons, radios, checkbox, date input) shows a 3 px `--ring` focus outline with 2 px offset on `focus-visible`, at full strength, and has a hover state from the design.
- **Icons**: lucide-react icons, decorative (`aria-hidden`), sized 20–22 px; no added text.
- **Pending state and skeleton**: a processed `<script>` in the page: on `submit` of any dashboard form, set `aria-busy="true"` on that form and disable its submit buttons; when the submitting form is the nausea form, also set `aria-busy="true"` on the plan block, which switches elements marked for skeletons (protein figure, meal rows) to skeleton blocks at their current size (`rounded-sm`, `bg-border`, text transparent) with no change in layout; notices are never marked. On `pageshow` with `event.persisted`, clear all busy and disabled state. No user-facing text.

#### 2. Dose log form

**File**: `src/components/DoseLogForm.astro`

**Intent**: The design's medication tiles and touch-size controls, with the same fields and wording.

**Contract**: The legend "Lek" and label "Data dawki" as 15 px semibold labels. The drug radios become three equal tiles in a 3-column grid (at least 52 px, `rounded-md`, `border-input`, hover `border-foreground bg-secondary`, checked `bg-primary text-primary-foreground` via `has-[:checked]`, focus ring via `has-[:focus-visible]`, disabled dashed and muted via `has-[:disabled]`, a check icon shown only when checked). The native radio stays the hit target over the whole tile; `name`, `value`, `required` and `checked` unchanged. The date `Input` gets the touch treatment through `className` (at least 48 px, 17 px, `rounded-md`, `border-input`, `bg-card`, hover `border-foreground`, `user-invalid:` and `aria-invalid:` 2 px `border-destructive`, disabled dashed and muted). The submit `Button` uses the touch size with the `default` variant (the primary action). Same `id`, `name`, `type`, `max`, `value`, action and method. Spacing with `gap-*`.

#### 3. Gate list

**File**: `src/lib/color-scan.repo.test.ts`

**Intent**: Keep the gate's file list complete.

**Contract**: Add any new `@/components/ui/*` file the dashboard files import (none expected). lucide-react icons need no entry.

#### 4. "After" capture and diff

**File**: `context/changes/dashboard-redesign/baseline/after/*.txt` (new)

**Intent**: Prove the wording and its order are unchanged.

**Contract**: Run `capture.mjs` into `after/` on the same day as `before/` (re-run `before/` from the Phase 1 commit with `git stash`-free means, for example a temporary worktree, if the day changed). `diff -r before after` must be empty.

### Success Criteria:

#### Automated Verification:

- Text diff is empty for all 12 states: `diff -r context/changes/dashboard-redesign/baseline/before context/changes/dashboard-redesign/baseline/after`
- Dashboard colour gate passes: `npx vitest run src/lib/color-scan.repo.test.ts`
- Full unit suite passes, including the pinned disclaimer tests: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- In the captured HTML of every state that shows them, each safety notice is present and not hidden: `MEAL_PLAN_DISCLAIMER` whenever the plan shows, `CYCLE_DISCLAIMER` in due-today, overdue and missed, the withheld message in both withheld states, `LONG_GAP_WARNING` in missed-long-gap; none sits inside an element with `hidden`, `sr-only`, `aria-hidden` or a skeleton marker (script check over the saved HTML)
- No `text-warning` and no warning tint in the dashboard files: `grep -rnE "text-warning([^-]|$)|warning/[0-9]" src/pages/dashboard.astro src/components src/layouts` finds nothing (`text-warning-foreground` is allowed)
- Interactive elements in the rendered dashboard HTML carry a minimum-size class of at least 44 px (script check listing every `a`, `button`, `input[type=radio|checkbox|date]` without one; inline source links inside sentences are the allowed exception)
- A very long meal name renders with the wrapping classes: insert a temporary meal with a 200-character name into the local database (SQL against 127.0.0.1, no reset), confirm `/dashboard` contains it inside an element with `break-words`, then delete the row

#### Manual Verification:

- At 360 px and at desktop width, in light and dark, the dashboard matches the approved prototype in hierarchy and styling for: default, nausea on, withheld (low weight and doctor), overdue, missed with long gap, no meals, no dose, long meal names, success, error
- Hover and focus-visible are visible on every interactive element; tab order follows the DOM order without traps
- Toggling nausea shows the skeleton over the protein figure and meals with no layout shift while every notice stays readable; submitting a dose shows the disabled button state; going back in history restores an enabled page
- Long meal names wrap without overflow at 360 px
- With the OS in dark mode, the warning fills, info notices and accent chip are legible

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Phase 3: Warning guard, conventions and agent rule

### Overview

Lock in the warning-fill rule and correct the docs that taught the old usage.

### Changes Required:

#### 1. Warning guard in the dashboard gate

**File**: `src/lib/color-scan.repo.test.ts`

**Intent**: Fail `npm test` if `--warning` comes back as a text colour or tint on the dashboard (binding note 2).

**Contract**: A new test over `DASHBOARD_FILES` that reports `file:line match` for `text-warning` (not `text-warning-foreground`) and for `warning/<opacity>` utilities, and for `color: var(--warning)` or a `color-mix` with `--warning` used as `color` in style blocks. It must pass on the redesigned files and fail on a temporary `text-warning` (revert after).

#### 2. Design-sync conventions

**File**: `.design-sync/conventions.md`

**Intent**: Stop teaching `text-warning` before the next design-sync.

**Contract**: The Status bullet says `warning` is only a solid fill (`bg-warning text-warning-foreground`) with an icon and a text label, never text or a tint; `destructive`, `success` and `info` are used as border, icon or text on the card surface, and their `-foreground` sits on their solid fill. Add the radius scale (`rounded-sm/md/lg/xl/pill`) and that the font is `font-sans` (Source Sans 3). The Setup paragraph notes that the app follows the OS preference by putting `dark` on `<html>`. The snippet's `Alert` example uses `variant="info"` for a disclaimer, with an icon. Keep the rest.

#### 3. Agent UI rule

**File**: `CLAUDE.md` (also `AGENTS.md` via the symlink)

**Intent**: Keep later sessions from reintroducing warning text (it is not derivable from the stack).

**Contract**: One sentence appended to the existing "UI colours" bullet under `### Key conventions`, above the `10x-cli` BEGIN marker: `warning` is only a solid `bg-warning text-warning-foreground` fill with an icon and a label, never a text colour or tint; the dashboard gate enforces it.

### Success Criteria:

#### Automated Verification:

- The warning guard passes: `npx vitest run src/lib/color-scan.repo.test.ts`
- The guard is real: a temporary `text-warning` in `dashboard.astro` makes it fail (revert after)
- Full unit suite passes: `npm test`
- Lint passes: `npm run lint`
- `grep -nE "text-warning([^-]|$)|warning/[0-9]" .design-sync/conventions.md` finds nothing (`text-warning-foreground` is taught there and allowed)
- The UI rule's line number in `CLAUDE.md` is lower than the `10x-cli` BEGIN marker's

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase. In an unattended run, do not wait: leave the manual rows unticked and list each under `NEEDS HUMAN CHECK` in `decisions.md`.

---

## Testing Strategy

### Unit Tests:

- The existing `cycle`, `mealplan` and `protein` tests keep pinning every disclaimer the dashboard renders; they must pass unchanged.
- `color-scan.repo.test.ts`: the existing literal-colour gate and import completeness, plus the new warning guard with a positive break test.

### Integration Tests:

- `capture.mjs` before/after over 12 states against the local Supabase: the sequential text diff is the wording proof.
- Script checks over the saved HTML: notices present and not hidden; minimum touch-size classes; long meal name wrapping.

### Manual Testing Steps:

1. `npm run dev`, sign in with a synthetic account on the local Supabase, set each state (profile weight, doses at the dates above, nausea, withheld flags).
2. Check each state at 360 px and desktop, light and dark (switch the OS or the browser's emulated `prefers-color-scheme`).
3. Tab through every control; hover each; toggle nausea and watch for layout shift; submit a dose; use browser back.

## Performance Considerations

The variable font adds about 30–60 KB per used subset, loaded once and cached; `unicode-range` limits it to latin and latin-ext for Polish. The pending-state script is a few hundred bytes. Static React components add no client JS.

## Migration Notes

No data or API change. Rollback is a revert of the change's commits and removal of the font package.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-23, MS-02, MS-04)
- Approved design: `context/design/ui-redesign/README.md`, `tokens.md`, `prototype/dozelia-theme.css`, `prototype/app.jsx`, `prototype/dashboard.css`
- Design brief (states list): `context/foundation/design-brief.md`
- Previous slice: `context/archive/2026-10-11-dashboard-token-contract/` (plan, decisions, `baseline/*.txt`)
- Decisions: `context/changes/dashboard-redesign/decisions.md`
- Lessons applied: "Use todayInWarsaw for every calendar today", "Pin required clinical disclaimer wording…", "Format decimals with pl-PL…", "List every unverifiable manual row…" (`context/foundation/lessons.md`)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baseline harness, tokens, font, theme and component variants

#### Automated

- [x] 1.1 "Before" text captured for all 12 states, and states 1–5 match the archived S-21 baseline — a0a4a71
- [x] 1.2 Every colour variable in `global.css` equals `prototype/dozelia-theme.css`, no new `--color-*` registration — a0a4a71
- [x] 1.3 Lint passes: `npm run lint` — a0a4a71
- [x] 1.4 Unit tests pass, including the dashboard colour gate: `npm test` — a0a4a71
- [x] 1.5 Type check passes: `npx astro check` — a0a4a71
- [x] 1.6 Build passes and the build contains the Source Sans 3 woff2 files: `npm run build` — a0a4a71
- [x] 1.7 No third-party font host in source or build output — a0a4a71
- [x] 1.8 Token contrast holds in both themes (one-off script, evidence in `decisions.md`) — a0a4a71

#### Manual

- [ ] 1.9 Dashboard follows the OS theme with no flash; other pages keep their look apart from tokens and font

### Phase 2: Dashboard in the approved design, all states

#### Automated

- [x] 2.1 Text diff is empty for all 12 states — c3301d2
- [x] 2.2 Dashboard colour gate passes: `npx vitest run src/lib/color-scan.repo.test.ts` — c3301d2
- [x] 2.3 Full unit suite passes, including the pinned disclaimer tests: `npm test` — c3301d2
- [x] 2.4 Lint passes: `npm run lint` — c3301d2
- [x] 2.5 Type check passes: `npx astro check` — c3301d2
- [x] 2.6 Build passes: `npm run build` — c3301d2
- [x] 2.7 Every safety notice is present and not hidden in each state that shows it — c3301d2
- [x] 2.8 No `text-warning` and no warning tint in the dashboard files — c3301d2
- [x] 2.9 Interactive elements carry a minimum-size class of at least 44 px — c3301d2
- [x] 2.10 A very long meal name renders with the wrapping classes — c3301d2

#### Manual

- [ ] 2.11 Dashboard matches the approved prototype at 360 px and desktop, light and dark, in every listed state
- [ ] 2.12 Hover and focus-visible visible everywhere; tab order follows the DOM
- [ ] 2.13 Nausea skeleton without layout shift and with notices readable; disabled submit state; back restores the page
- [ ] 2.14 Long meal names wrap without overflow at 360 px
- [ ] 2.15 Warning fills, info notices and accent chip legible in dark mode

### Phase 3: Warning guard, conventions and agent rule

#### Automated

- [x] 3.1 The warning guard passes: `npx vitest run src/lib/color-scan.repo.test.ts` — e18f1b0
- [x] 3.2 The guard is real: a temporary `text-warning` makes it fail — e18f1b0
- [x] 3.3 Full unit suite passes: `npm test` — e18f1b0
- [x] 3.4 Lint passes: `npm run lint` — e18f1b0
- [x] 3.5 `.design-sync/conventions.md` no longer teaches `text-warning` or warning tints — e18f1b0
- [x] 3.6 The UI rule sits above the `10x-cli` BEGIN marker in `CLAUDE.md` — e18f1b0
