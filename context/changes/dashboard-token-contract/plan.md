# Dashboard Token Contract Implementation Plan

## Overview

Roadmap slice S-21 (milestone M-6 ui-redesign, PRD refs MS-03 and MS-05). The dashboard is redrawn using only design tokens from `src/styles/global.css` and shared shadcn components. The style file gets the missing functional colours (error, warning, success, info) with their text colours. A hard-coded-colour scan proves that no literal colour is left on the screen. A short UI rule in `CLAUDE.md` asks later agent sessions to follow the same contract. This gives S-22 (the Claude Design import) a clean base. The dashboard must keep the same content and meaning, and should look close to how it looks today.

## Current State Analysis

- `src/pages/dashboard.astro` (307 lines) uses no tokens. Its colours are purple, blue, amber, emerald, red and white Tailwind classes, plus the `bg-cosmic` utility, which is a hex gradient defined in `src/styles/global.css:113`. The roadmap counts 33 hard-coded colour classes in this file.
- `src/components/DoseLogForm.astro` is rendered only on the dashboard. It has the same purple, blue and white literals on its native radios, date input and submit button.
- `src/components/Banner.astro` is rendered by `src/layouts/Layout.astro:23` on every page, including the dashboard, when Supabase config is missing. `src/pages/index.astro:10` also uses its `info` variant. Its colours are hex literals in a `<style>` block.
- `src/styles/global.css` holds shadcn's neutral factory tokens for `:root` and `.dark` and registers them in `@theme inline`. It has `--destructive` but no `--destructive-foreground`, and no success, warning or info tokens. The `dark` custom variant is `&:is(.dark *)` (`global.css:4`), so a `dark` class on any ancestor switches its subtree to the dark tokens.
- Shared components in `src/components/ui/` are `button.tsx`, `checkbox.tsx` and `LibBadge.astro`. The destructive variant of `button.tsx` uses `text-white` (`button.tsx:14`), which is a literal. `components.json` is set up for shadcn "new-york" with CSS variables, so `npx shadcn@latest add` works.
- The required disclaimer wording is already exported constants pinned by unit tests: `CYCLE_DISCLAIMER` (`src/lib/services/cycle.test.ts:117`), `MEAL_PLAN_DISCLAIMER`, `PROTEIN_CARD_NOTES` and `PROTEIN_RULE`. The rewiring must keep rendering them from those constants.
- The pattern to follow for a source scan is `src/lib/copy-scan.ts` (a pure finder function) with `copy-scan.test.ts` (unit cases) and `copy-scan.repo.test.ts` (walks real files and expects no findings). These run in `npm test`, which is a CI step (`.github/workflows/ci.yml:21`).
- `AGENTS.md` is a symlink to `CLAUDE.md`. Lines 64–107 of `CLAUDE.md` sit between `10x-cli` markers that the course tool overwrites.

## Desired End State

- `global.css` defines `--destructive-foreground`, `--success`, `--success-foreground`, `--warning`, `--warning-foreground`, `--info` and `--info-foreground` for both `:root` and `.dark`, and registers each as `--color-*` in `@theme inline`. The values are labelled placeholders until S-22.
- `src/components/ui/` has shadcn `card.tsx`, `alert.tsx` (with added `warning`, `success` and `info` variants) and `input.tsx`, added from the registry.
- `dashboard.astro`, `DoseLogForm.astro`, `Banner.astro` and `Layout.astro` contain no hard-coded colours. The dashboard is a dark-token screen, drawn with Card, Alert, Input and Button.
- `src/lib/color-scan.ts`, its unit tests and a dashboard-scoped repo test exist. `npm test` fails if a literal colour comes back on the dashboard.
- `CLAUDE.md` has a short UI rule outside the `10x-cli` markers.
- The rendered dashboard text is identical to the pre-change baseline in every state that was checked.

### Key Discoveries:

- `global.css:4`: `@custom-variant dark (&:is(.dark *))`. A `dark` class on the dashboard wrapper is enough to apply the dark tokens there without touching other pages.
- `src/lib/copy-scan.repo.test.ts:15-21`: an explicit `inScope` filter is the pattern for limiting a repo scan to a file set.
- `src/components/auth/SubmitButton.tsx` and `src/components/profile/ProfileForm.tsx` already import `@/components/ui/button` inside React islands. No `.astro` file renders a shadcn React component yet; this slice is the first to do so.
- The dashboard's nausea checkbox submits through an inline `onchange="this.form.requestSubmit()"`, and its radios post natively. The shadcn checkbox and radio-group are Radix widgets that need hydration, so they would change behaviour.

## What We're NOT Doing

- No redesign. The look stays close to today's (a dark, single-column card). The real design comes in S-22 and S-23.
- No change to wording, order, conditions or links on the dashboard, and no change to `src/lib/services/*` constants.
- No change to other pages (`index`, `profile`, `taper`, `auth/*`), `Topbar.astro` or `Welcome.astro`. They keep `bg-cosmic` and their literals (see the FOLLOW-UPs in `decisions.md`). The one exception is the `Banner` `info` variant on `index.astro`: it changes from hex to token colours because `Banner` is shared.
- The `bg-cosmic` utility is not deleted from `global.css`, because other pages still use it.
- The scan does not cover the whole repo and is not a separate build step. S-26 widens it.
- No shadcn radio-group, checkbox or label on the dashboard. Native inputs stay, styled with token classes.
- No changes to the neutral factory token values.
- No visual-regression tooling.

## Implementation Approach

Build the contract first: tokens, then components. Then build the scan with unit tests so it is trusted before it judges real files. Last, capture a text baseline of the dashboard, rewire the four files to tokens and components, turn on the dashboard-scoped repo test, and add the agent rule. Each phase leaves `npm run lint`, `npm test`, `npx astro check` and `npm run build` green.

## Critical Implementation Details

- **React components in `.astro` files**: Card, Alert, Input and Button are React components rendered statically (no `client:` directive). Astro wraps the slotted children of a static React component in an `<astro-static-slot>` element (`display: contents`). Spacing between those children must come from `gap-*` on the component, not from `space-y-*`, which targets direct children. Static rendering is enough: the dashboard's forms post natively, and none of these components needs JS.
- **Alert role**: shadcn `Alert` hard-codes `role="alert"`. Today the notices use `role="note"` and the success and error messages have no role. Pass `role="note"` for the notices. Pass `role={undefined}` for the success and error messages to keep today's semantics. The props spread after the default, so the override wins.
- **Alert content**: put the text of every `Alert` inside `AlertDescription` (see Phase 1, step 2); otherwise it lands in the zero-width first grid column.
- **Baseline before editing**: capture the rendered dashboard text (Phase 3, step 1) before any edit to `dashboard.astro`. The "meaning unchanged" check is a diff against that baseline.

## Phase 1: Token contract and shared components

### Overview

Add the functional colour tokens and the shadcn components the dashboard needs. Nothing on screen changes yet.

### Changes Required:

#### 1. Functional colour tokens

**File**: `src/styles/global.css`

**Intent**: Add the error text colour and the success, warning and info colours, each with a text colour, for light and dark, so that state colours come from the style file. Mark the new values as placeholders until S-22 with a short CSS comment.

**Semantics**: `--<name>` is the state colour used as text and border colour, and as a tint with opacity (`bg-<name>/10`, `border-<name>/30`). `--<name>-foreground` is the text colour on a solid `bg-<name>` fill. Only `--destructive-foreground` is consumed in this slice (Button); the other three foreground tokens are defined for S-22 and later screens.

**Contract**: New variables in both `:root` and `.dark`: `--destructive-foreground`, `--success`, `--success-foreground`, `--warning`, `--warning-foreground`, `--info`, `--info-foreground`, in the same `oklch()` form as the existing ones. Pick values close to today's emerald, amber, red and blue, and make sure that in `.dark` the base colour reads as text on a dark card (as `text-amber-200` does today) and that in `:root` the base colour is legible as text on its own light tint (the Banner uses it there). Each one is registered in `@theme inline` as `--color-<name>: var(--<name>)`. Existing tokens and `bg-cosmic` are unchanged.

#### 2. Shared components from the shadcn registry

**File**: `src/components/ui/card.tsx`, `src/components/ui/alert.tsx`, `src/components/ui/input.tsx` (new)

**Intent**: Add the components the dashboard audit needs (panels, notices and messages, the date input) from the registry, not hand-written.

**Contract**: `npx shadcn@latest add card alert input`. If the CLI cannot reach the registry, stop and report it; do not hand-write the files. In `alert.tsx`, add `warning`, `success` and `info` variants to the existing `cva` next to `default` and `destructive`, using only token classes (for example, a tinted background, a tinted border and the base colour as text). The existing exports and the `data-slot` attributes stay unchanged. The registry `Alert` root is a grid whose text column is `col-start-2` (`AlertDescription`) and whose first column is zero-width when there is no icon, so text placed directly in `Alert` would collapse. Check the generated `alert.tsx` and render every notice's text inside `AlertDescription`.

#### 3. Button destructive literal

**File**: `src/components/ui/button.tsx`

**Intent**: Replace `text-white` in the destructive variant with the new token, so that a shared component the dashboard renders has no literal colour.

**Contract**: `text-white` → `text-destructive-foreground` at `button.tsx:14`. No other change.

### Success Criteria:

#### Automated Verification:

- Lint passes: `npm run lint`
- Unit tests pass: `npm test`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- `global.css` defines all seven new variables in both `:root` and `.dark` and registers them in `@theme inline` (grep count 7 + 7 + 7)

#### Manual Verification:

- `npm run dev`, `/dashboard` and `/` look unchanged (nothing uses the new tokens yet)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Hard-coded colour scan

### Overview

A pure finder for literal colours in `.astro` and `.tsx` source, with unit tests that pin what counts and what does not.

### Changes Required:

#### 1. Scan module

**File**: `src/lib/color-scan.ts` (new)

**Intent**: Find hard-coded colours in component and page source, so that a test can fail on them. Follow the style of `copy-scan.ts`: dependency-free, with a short header comment.

**Contract**: `export interface ColorFinding { line: number; match: string }` and `export function findHardCodedColors(source: string): ColorFinding[]`, with 1-based line numbers. It flags:

- Tailwind colour-palette utilities, including any variant prefix (`hover:`, `dark:`, `focus:` …) and an optional `/opacity`. The prefixes are `bg`, `text`, `border` (with sides), `from`, `via`, `to`, `ring`, `ring-offset`, `outline`, `fill`, `stroke`, `decoration`, `placeholder`, `accent`, `caret`, `divide`, `shadow`. They are followed by a palette name with a shade (`slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose`-`50…950`) or by `white` or `black`.
- Arbitrary colour values in brackets: `[#…]`, `[rgb(`, `[hsl(`, `[oklch(` and the like.
- Inside `<style>` blocks and `style="…"` attributes: hex colours and functional colour notations (`rgb`, `rgba`, `hsl`, `hsla`, `oklch`, `oklab`, `lab`, `lch`, `color(`).
- The legacy literal-colour utility `bg-cosmic`, exported as a constant list so S-26 can extend it.

It does not flag token classes (`bg-card`, `text-warning`, `border-border/50` …), `transparent`, `current`, `inherit`, or a `#fragment` in `href` attributes.

#### 2. Unit tests

**File**: `src/lib/color-scan.test.ts` (new)

**Intent**: Pin what counts and what does not, so that the repo test is trustworthy.

**Contract**: Cases cover a palette class with variant and opacity (`hover:bg-red-900/40`), `text-white` and `border-white/10`, gradient stops (`from-blue-200`), arbitrary hex (`bg-[#0a0e1a]`), hex and `rgb()` inside a `<style>` block, `bg-cosmic`, and correct line numbers. Negative cases: token classes including the new functional ones with opacity, `text-transparent`, `href="#add"`, token classes that resemble palette names, such as `bg-card-foreground`, and words such as `red` in plain copy text, and look-alikes that must not match on a partial name such as `text-whitespace-nowrap` or `bg-redacted` (match on a whole class token).

### Success Criteria:

#### Automated Verification:

- New unit tests pass: `npx vitest run src/lib/color-scan.test.ts`
- Lint passes: `npm run lint`
- Full unit suite passes: `npm test`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 3: Rewire the dashboard and turn on the gate

### Overview

Capture a text baseline, then draw the dashboard, its form, the banner and the layout from tokens and shared components. Turn on the dashboard-scoped scan and add the agent rule.

### Changes Required:

#### 1. Text baseline (before any page edit)

**File**: `context/changes/dashboard-token-contract/baseline/` (new, plain text files)

**Intent**: Record what the dashboard shows today, so that "same content and meaning" is checked by a diff and not by eye.

**Contract**: With local Supabase (`npx supabase start`) and `npm run dev`, sign up a test account with a synthetic address (for example `baseline@example.invalid`) and capture `/dashboard` HTML with curl and the session cookie. Capture these states: no weight and no dose; weight set and a dose logged today; the same with `?nausea=1`; `?success=1`; `?error=<a known code from src/lib/errors.ts>`. Strip tags and collapse whitespace, replace the account email with `<EMAIL>`, then save one `.txt` per state. Delete the test account afterwards via `/api/account/delete`.

#### 2. Dashboard page

**File**: `src/pages/dashboard.astro`

**Intent**: Replace every literal colour and `bg-cosmic` with tokens and shared components while keeping structure, wording, conditions, order and links.

**Contract**: The root wrapper gets the `dark` class and `bg-background text-foreground` in place of `bg-cosmic`. The main panel and the inner panels (cycle, protein, meal items) become `Card` (or token-classed elements inside a Card), with `bg-card`, `text-card-foreground` and `border-border`. Muted text uses `text-muted-foreground`. Links use `text-primary` with the existing `hover:underline`. The gradient heading becomes plain `text-foreground`. The success and error messages use `Alert` with the `success` and `destructive` variants (`role={undefined}`). The three `role="note"` notices and the withheld-protein note use `Alert` with the `warning` variant (`role="note"`). The overdue line and the long-gap warning use `text-warning`. The delete-dose and sign-out buttons use `Button` (`destructive`/`outline` variants, `type="submit"`). The nausea checkbox stays native, with token classes (`accent-primary border-input`). All constants are still rendered from `src/lib/services/*`.

#### 3. Dose log form

**File**: `src/components/DoseLogForm.astro`

**Intent**: Same rewiring for the dose form, which is rendered only on the dashboard.

**Contract**: The labels and legend use `text-muted-foreground`. The native radios use token classes. The date input becomes shadcn `Input` with the same `id`, `name`, `type`, `required`, `max` and `value`. The submit button becomes `Button` (`outline` or `secondary`). The form still posts to `/api/doses`.

#### 4. Banner and layout

**File**: `src/components/Banner.astro`, `src/layouts/Layout.astro`

**Intent**: Remove the hex literals from the banner shared by the dashboard (config error) and the home page (info), and confirm that the layout has none.

**Contract**: The `info`, `warning` and `error` variants map to the `info`, `warning` and `destructive` tokens (background tint, matching text colour, border) through token classes or `var(--…)` in the scoped `<style>`. Roles and markup stay unchanged. `Layout.astro` keeps its structure; only colours change, and only if the scan finds any.

#### 5. Dashboard-scoped repo gate

**File**: `src/lib/color-scan.repo.test.ts` (new)

**Intent**: Fail `npm test` if a literal colour comes back on the dashboard. This is the "scan showing no hard-coded colours left on it".

**Contract**: An explicit exported list `DASHBOARD_FILES` contains `src/pages/dashboard.astro`, `src/layouts/Layout.astro`, `src/components/Banner.astro`, `src/components/DoseLogForm.astro` and the `src/components/ui/*.tsx` files those import (`button`, `card`, `alert`, `input`). The test asserts that each file exists and that `findHardCodedColors` returns `[]` for all of them, reporting `file:line match` on failure, as `copy-scan.repo.test.ts` does.

#### 6. Agent UI rule

**File**: `CLAUDE.md` (also visible as `AGENTS.md` via the symlink)

**Intent**: Keep the contract for later sessions (MS-05).

**Contract**: Add a 2–3 sentence bullet under `### Key conventions`, above the `10x-cli` BEGIN marker. It says colours come only from the tokens in `src/styles/global.css` (including `success`, `warning`, `info` and `destructive`), that no palette classes, `white`/`black` or hex values are used in views, that shared pieces come from `src/components/ui/` (added with `npx shadcn@latest add`), and that `src/lib/color-scan.repo.test.ts` enforces this for the dashboard.

### Success Criteria:

#### Automated Verification:

- Dashboard colour gate passes: `npx vitest run src/lib/color-scan.repo.test.ts`
- Full unit suite passes, including the pinned disclaimer tests: `npm test`
- Lint passes: `npm run lint`
- Type check passes: `npx astro check`
- Build passes: `npm run build`
- Gate is real: temporarily adding `text-red-500` to `dashboard.astro` makes the repo test fail (revert after)
- The UI rule sits outside the `10x-cli` markers (its line number in `CLAUDE.md` is lower than the BEGIN marker's)

#### Manual Verification:

- The rendered dashboard text per state matches the Phase 3 baseline (diff of stripped `/dashboard` HTML via curl against local Supabase, same 5 states)
- The `/dashboard` HTML contains `data-slot="card"`, `data-slot="alert"` and `data-slot="input"`, and the notices keep `role="note"`
- In a browser, the dashboard is still a dark single-column card that reads close to today's, and the notices, success and error messages and the delete button are visibly distinct
- In a browser, the nausea checkbox still reloads the filtered meals, and logging and deleting a dose still work
- In a browser, the home page's account-deleted info banner is legible

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Testing Strategy

### Unit Tests:

- `color-scan.test.ts`: positive and negative cases for every rule in the scan contract, plus line numbers.
- The existing `cycle`, `mealplan` and `protein` tests keep pinning the disclaimer wording the dashboard renders.

### Integration Tests:

- `color-scan.repo.test.ts` over the real dashboard file set in `npm test`, which already runs in CI.

### Manual Testing Steps:

1. Capture the baseline (Phase 3, step 1) before edits, and capture again after them. `diff` each state.
2. curl `/dashboard` and check the `data-slot` and `role="note"` attributes.
3. In a browser, check the dashboard look, the nausea toggle, logging a dose, deleting a dose, and the home-page info banner.

## Performance Considerations

None. Statically rendered React components add no client JS.

## Migration Notes

None. There is no data or API change. Rollback is a revert of the change's commits.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-21, anchors MS-03 and MS-05)
- Decisions: `context/changes/dashboard-token-contract/decisions.md`
- Scan pattern: `src/lib/copy-scan.ts`, `src/lib/copy-scan.repo.test.ts:15`
- Disclaimer pinning: `src/lib/services/cycle.test.ts:117`
- Lessons applied: "Pin required clinical disclaimer wording…" and "List every unverifiable manual row…" (`context/foundation/lessons.md`)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Token contract and shared components

#### Automated

- [x] 1.1 Lint passes: `npm run lint` — 13eb998
- [x] 1.2 Unit tests pass: `npm test` — 13eb998
- [x] 1.3 Type check passes: `npx astro check` — 13eb998
- [x] 1.4 Build passes: `npm run build` — 13eb998
- [x] 1.5 `global.css` defines all seven new variables in both `:root` and `.dark` and registers them in `@theme inline` — 13eb998

#### Manual

- [ ] 1.6 `/dashboard` and `/` look unchanged

### Phase 2: Hard-coded colour scan

#### Automated

- [x] 2.1 New unit tests pass: `npx vitest run src/lib/color-scan.test.ts` — 4d5ba09
- [x] 2.2 Lint passes: `npm run lint` — 4d5ba09
- [x] 2.3 Full unit suite passes: `npm test` — 4d5ba09

### Phase 3: Rewire the dashboard and turn on the gate

#### Automated

- [x] 3.1 Dashboard colour gate passes: `npx vitest run src/lib/color-scan.repo.test.ts` — 54c09c8
- [x] 3.2 Full unit suite passes, including the pinned disclaimer tests: `npm test` — 54c09c8
- [x] 3.3 Lint passes: `npm run lint` — 54c09c8
- [x] 3.4 Type check passes: `npx astro check` — 54c09c8
- [x] 3.5 Build passes: `npm run build` — 54c09c8
- [x] 3.6 Gate is real: a temporary `text-red-500` in `dashboard.astro` fails the repo test — 54c09c8
- [x] 3.7 The UI rule sits outside the `10x-cli` markers — 54c09c8

#### Manual

- [x] 3.8 Rendered dashboard text per state matches the Phase 3 baseline — 54c09c8
- [x] 3.9 `/dashboard` HTML contains the card, alert and input data-slots, and the notices keep `role="note"` — 54c09c8
- [ ] 3.10 Dashboard is still a dark single-column card close to today's, with distinct notices, messages and delete button
- [ ] 3.11 Nausea toggle, dose logging and dose deletion still work in a browser
- [ ] 3.12 Home-page account-deleted info banner is legible
