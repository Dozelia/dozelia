# Every Screen in Polish Implementation Plan

## Overview

Roadmap slice S-17 (MS-03): make every screen of the app Polish — `lang="pl"`, Polish page titles, no English copy left in pages, components or the display-copy constants they render — and add an automated Vitest scan that fails when a new English string lands. Decisions taken unattended are logged in `context/changes/polish-screen-copy/decisions.md`.

## Current State Analysis

The PRD and the meal seed data are already Polish (`supabase/migrations/20260928202417_create_doses_and_meals.sql:46`), and so is `src/lib/config-status.ts`. Everything else the user reads is English:

- Layout: `<html lang="en">` (`src/layouts/Layout.astro:14`); titles `Sign in`, `Sign up`, `Profile`, `Dashboard`, `Therapy exit plan`, and `content.heading` on confirm-email.
- Welcome / home: `src/components/Welcome.astro:23-110` still carries the starter's developer marketing copy ("A production-ready starter…", "Modern Stack"); `src/pages/index.astro:10` deleted-account banner.
- Navigation: `src/components/Topbar.astro`.
- Auth: `src/pages/auth/{signin,signup,confirm-email}.astro`; React forms `src/components/auth/{SignInForm,SignUpForm,PasswordToggle}.tsx` (labels, placeholders, `pendingText`, button text, client-side validation messages, password hint with an English plural at `SignUpForm.tsx:58-62`).
- Profile: `src/pages/profile.astro`, `src/components/profile/{ProfileForm,DeleteAccountForm}.tsx` (exclusion labels at `ProfileForm.tsx:15-18`, weight validation messages, success text).
- Dashboard: `src/pages/dashboard.astro:86-297` — headings, cycle status sentences with an English plural (`day`/`days`, line ~141), inline clinical disclaimers (lines ~161-174), protein card copy, nausea toggle, meal list copy, and `formatDate` using `"en-GB"` (line 78).
- Dose form: `src/components/DoseLogForm.astro:16,34` plus the `submitLabel` props passed from the dashboard.
- Taper: `src/pages/taper.astro` — headings, form labels, inline disclaimer (lines 44-45), schedule rows (`From week`, `Weeks`, `Stop`, `once weekly`).
- Display-copy constants rendered on screen: `MEAL_PHASE_LABELS` (`src/lib/services/mealplan.ts:10-12`), `PROTEIN_RULE` source labels, `PROTEIN_GUARD` messages, `PROTEIN_OPT_OUT` texts (`src/lib/services/protein.ts:10-41`). `PROTEIN_GUARD` wording is pinned in `src/lib/services/protein.test.ts:42-47`.

There is no language check anywhere. `npm test` (Vitest, `include: ["src/**/*.test.ts"]`) already runs in CI (`.github/workflows/ci.yml:21`), so a Vitest-based scan needs no new CI step.

## Desired End State

- Every page renders `<html lang="pl">` and a Polish `<title>`.
- No English copy remains in `src/pages/**/*.astro` (outside `src/pages/api/`), `src/components/**/*.{astro,tsx}` (outside `src/components/ui/`), or the display-copy constants in `src/lib/services/{mealplan,protein,cycle,taper}.ts`; dates are formatted `pl-PL`; counted nouns use correct Polish plural forms.
- Clinical disclaimers that were inline in the dashboard and taper templates live as exported constants and are pinned in unit tests (lessons.md rule).
- `npm test` contains a repo-wide scan that fails on any English marker word outside a short explicit allow-list, and fixture tests that prove the scanner catches English and accepts Polish plus allow-listed tokens.

Verify: `npm test`, `npm run lint`, `npx astro check`, `npm run build`, and `curl` the rendered pages for `lang="pl"`, Polish titles and absence of English phrases.

### Key Discoveries:

- Delete-account confirm token `DELETE` is an API contract: `src/pages/api/account/delete.ts:9` (`z.literal("DELETE")`) and `scripts/smoke.mjs:70` — kept, allow-listed.
- Errors shown via `?error=` (`dashboard.astro:56,103`, `profile.astro:38`, auth pages) are runtime strings from API routes — S-18's scope, not scanned here.
- `protein.test.ts:42-47` pins the English `PROTEIN_GUARD` wording; it must be updated with the translation.
- No smoke-test assertion depends on English page text (`scripts/smoke.mjs` only checks statuses and redirect locations).
- Lesson "Pin required clinical disclaimer wording with an automated check" applies to the dashboard and taper disclaimers being re-worded.

## What We're NOT Doing

- API route messages, Supabase auth error mapping, and the `?error=` text they produce (S-18 `polish-error-messages`).
- Email templates (S-19 `polish-auth-emails`).
- Changing the `DELETE` confirmation token (API + smoke contract; FOLLOW-UP in decisions.md).
- Any i18n framework, locale switching or English fallback — the product is Polish-only.
- New clinical, medical or legal content: disclaimers and protein messages are translated faithfully, nothing added or removed.
- shadcn primitives in `src/components/ui/` (no user-facing copy) and code comments.
- Meal data (already Polish in the seed).
- `todayInWarsaw` in `src/lib/services/cycle.ts` (`en-CA` is a formatting locale, not copy; lessons.md forbids changing how the calendar date is derived).

## Implementation Approach

Build the scanner first as a pure, tested function so its rules are pinned before any copy moves. Translate in two passes (shell/auth/welcome, then the in-app screens with their display constants and disclaimers), keeping lint, types and existing tests green after each. Turn on the repo-wide scan last, when it can pass; from then on it is the gate that keeps the app Polish.

## Critical Implementation Details

- **Scanner false positives**: Polish shares short words with English (`a`, `i`, `to`, `do`, `on`, `no`, `na`, `plan`, `stop`, `email`). The marker-word list must be English-only words; whole-word, case-insensitive match where `_` counts as a word character, so code identifiers like `post_injection` or `lactose_intolerance` never match. JS string literals (frontmatter, `.ts`, `.tsx` script code) are scanned only when they contain whitespace or start with an uppercase letter, so code literals such as `"doses"`, `"weight"` (zod keys, table names, form field names) or `"post_injection"` never match; JSX text, template text nodes and user-visible attributes (`placeholder`, `aria-label`, `title`, `alt`, `label`, `content`, and `*Text`/`*Label` props) are always scanned. Exclude `class`/`className`, `href`, `src`, `id`, `name`, `type`, `value`, `action`, `method`, `autoComplete`, import specifiers and URLs from what is scanned.
- **Polish plurals**: `1 dzień / 2 dni / 5 dni` and `1 znak / 2 znaki / 5 znaków` need the three-form rule; use `Intl.PluralRules("pl-PL")` (available in Node and workerd) behind one small helper rather than ad-hoc ternaries.

## Phase 1: English-copy scanner

### Overview

A pure scanner with fixture tests, not yet pointed at the repo.

### Changes Required:

#### 1. Scanner module

**File**: `src/lib/copy-scan.ts`

**Intent**: Find English user-facing copy in a source file so a test can fail on it.

**Contract**: `export function findEnglishCopy(source: string, kind: "astro" | "tsx" | "ts"): { line: number; word: string; text: string }[]`. Extracts user-visible text — template text nodes and string/template literals (for `.astro`, both the template and the frontmatter; for `.tsx`/`.ts`, JSX text and string/template literals) — skipping the non-copy attributes/specifiers listed in Critical Implementation Details. Flags whole-word matches from an exported `ENGLISH_MARKERS` list (English-only words such as `the`, `your`, `you`, `and`, `with`, `of`, `is`, `are`, `for`, `please`, `enter`, `password`, `required`, `sign`, `account`, `back`, `show`, `select`, `save`, `saved`, `delete`, `profile`, `weight`, `goal`, `meal`, `meals`, `protein`, `today`, `next`, `not`, `has`, `have`, `been`, `this`, `from`, `day`, `days`, `week`, `weeks`, `weekly`, `dose`, `medication`, `advice`, `only`, `create`, `remove`, `edit`, `therapy`, `when`, `current`, `welcome`, `dashboard`, `type`, `confirm`, `hide`, `characters`, `match`, `valid`), minus an exported `COPY_ALLOW_LIST`. The allow-list stays short and explicit: `Dozelia`, `Ozempic`, `Mounjaro`, `Wegovy`, `Supabase`, `DELETE`, and the citation proper names actually rendered (e.g. `Am J Clin Nutr`). Units (`mg`, `g`, `kg`, `g/kg`) need no entry because they are not markers.

#### 2. Scanner tests

**File**: `src/lib/copy-scan.test.ts`

**Intent**: Prove the scanner catches English and does not flag Polish, identifiers, Tailwind classes or allow-listed tokens.

**Contract**: Fixtures covering: English JSX text and placeholder → flagged with line number; English `.astro` template text and `<title>`-style prop → flagged; Polish sentences containing `a`, `i`, `to`, `do`, `na`, `plan` → not flagged; `className="… text-blue-100/80"` and `value="post_injection"` → not flagged; `Wpisz DELETE, aby potwierdzić` and `Ozempic` → not flagged; lowercase single-word code literals (`"weight"`, `"doses"`) in script code → not flagged, while `"Save"` and `"your profile"` → flagged.

### Success Criteria:

#### Automated Verification:

- Scanner fixture tests pass: `npm test`
- Lint passes: `npm run lint`

---

## Phase 2: Layout, home, navigation and auth screens

### Overview

Polish shell: document language, the public pages and the auth flow.

### Changes Required:

#### 1. Layout

**File**: `src/layouts/Layout.astro`

**Intent**: Declare Polish as the page language.

**Contract**: `<html lang="pl">`; default title stays `Dozelia`.

#### 2. Home and navigation

**Files**: `src/pages/index.astro`, `src/components/Welcome.astro`, `src/components/Topbar.astro`

**Intent**: Replace the starter's developer copy with short Polish Dozelia copy describing only shipped features (dose journal, cycle-day meal plan with protein goal, therapy exit plan); translate the deleted-account banner and nav links.

**Contract**: No new product claims beyond existing features; nav labels match the page titles used in Phase 3 (e.g. `Panel`, `Wyloguj się`, `Zaloguj się`, `Załóż konto`).

#### 3. Auth pages and forms

**Files**: `src/pages/auth/{signin,signup,confirm-email}.astro`, `src/components/auth/{SignInForm,SignUpForm,PasswordToggle}.tsx`; also check `FormField.tsx`, `SubmitButton.tsx`, `ServerError.tsx` in the same folder (in scan scope; translate any user-facing default text found, leave `?error=` content to S-18)

**Intent**: Polish titles, headings, labels, placeholders, `aria-label`s, pending texts, buttons and client-side validation messages.

**Contract**: Page titles Polish (e.g. `Logowanie`, `Rejestracja`); the `SignUpForm` remaining-characters hint uses the Polish plural helper. `ServerError` still renders whatever `?error=` carries (S-18).

#### 4. Polish plural helper

**File**: `src/lib/utils.ts` (+ `src/lib/utils.test.ts` if absent)

**Intent**: One helper for counted nouns used by `SignUpForm` and the dashboard.

**Contract**: `plPlural(count: number, forms: { one: string; few: string; many: string }): string` backed by `Intl.PluralRules("pl-PL")`; tested for 1, 2, 4, 5, 12, 22.

### Success Criteria:

#### Automated Verification:

- Unit tests pass: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- `curl -s localhost:4321/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` each contain `lang="pl"` and a Polish `<title>`, and none of `Sign in`, `Sign up`, `production-ready`, `Not signed in`

#### Manual Verification:

- Client-side validation messages on sign-in/sign-up (empty fields, bad email, short password, mismatched passwords) appear in Polish in a browser

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 3.

---

## Phase 3: In-app screens, display constants and disclaimers

### Overview

Dashboard, dose form, profile, taper and the lib constants they render.

### Changes Required:

#### 1. Disclaimer constants

**Files**: `src/lib/services/mealplan.ts`, `src/lib/services/cycle.ts`, `src/lib/services/taper.ts` and their tests (`mealplan.test.ts`, `cycle.test.ts`, new `taper.test.ts`)

**Intent**: Move the inline clinical disclaimers out of `dashboard.astro` (meal-plan notice, "informational only" cycle notice, long-gap warning) and `taper.astro` (placeholder-schedule notice) into exported constants with faithful Polish translations, pinned in tests.

**Contract**: One exported constant (object or string) per disclaimer in the module that owns the rule; each test pins the exact Polish wording. Meaning unchanged — nothing added or removed.

#### 2. Protein and meal-phase copy

**Files**: `src/lib/services/protein.ts`, `src/lib/services/protein.test.ts`, `src/lib/services/mealplan.ts`, `src/lib/drugs.ts`

**Intent**: Translate `PROTEIN_GUARD`, `PROTEIN_OPT_OUT`, `MEAL_PHASE_LABELS` and the descriptive parts of the `PROTEIN_RULE` and `DRUG_CYCLE_RULES` source labels (keep document names as published, e.g. `SmPC`, `DailyMed`; translate only generic English words such as `section` and `label`); update the pinned wording in `protein.test.ts`.

**Contract**: Keys, thresholds and URLs unchanged; only string values change. Citation proper names (journal, organisation abbreviations) stay as published.

#### 3. Dashboard and dose form

**Files**: `src/pages/dashboard.astro`, `src/components/DoseLogForm.astro`

**Intent**: Translate all template copy, render disclaimers from the new constants, switch `formatDate` to `pl-PL`, use `plPlural` for overdue days.

**Contract**: Title `Panel`; `submitLabel` values Polish; dates still formatted in UTC from ISO dates (no timezone change).

#### 4. Profile

**Files**: `src/pages/profile.astro`, `src/components/profile/{ProfileForm,DeleteAccountForm}.tsx`

**Intent**: Translate title, headings, labels, exclusion option labels, weight validation messages, success text and delete-account copy.

**Contract**: Exclusion `value`s unchanged (DB check constraint); `CONFIRM_TEXT` stays `DELETE`, surrounding text Polish.

#### 5. Taper

**File**: `src/pages/taper.astro`

**Intent**: Translate title, labels, options, button, table headers and schedule rows; render the disclaimer from the taper constant.

**Contract**: Title `Plan zakończenia terapii`; schedule-row text derived from the same `weekStart`/`weekEnd`/`doseMg` values.

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including pinned Polish disclaimer and protein wording: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Production build succeeds: `npm run build`
- Signed-in `curl` of `/dashboard`, `/profile`, `/taper` (session cookie from a local Supabase test account, deleted afterwards via `/api/account/delete`) shows `lang="pl"`, Polish `<title>`, and none of `Dashboard`, `Medication`, `Therapy exit plan`, `Informational only`, `Back to dashboard`

#### Manual Verification:

- Profile form weight validation messages and the delete-account flow read in Polish in a browser
- Native-speaker review of the translated clinical disclaimers confirms the meaning matches the previous English wording

**Implementation Note**: After automated verification passes, pause for manual confirmation before Phase 4.

---

## Phase 4: Repo-wide English-copy gate

### Overview

Point the scanner at the real sources so any new English string fails `npm test`.

### Changes Required:

#### 1. Repo scan test

**File**: `src/lib/copy-scan.repo.test.ts`

**Intent**: Run `findEnglishCopy` over every in-scope source file and fail with file:line and the offending word.

**Contract**: Scans `src/pages/**/*.astro` excluding `src/pages/api/**`, `src/components/**/*.{astro,tsx}` excluding `src/components/ui/**`, `src/layouts/**/*.astro`, and the display-copy modules `src/lib/services/{mealplan,protein,cycle,taper}.ts` and `src/lib/drugs.ts`. Asserts an empty findings list. Also asserts the file list is non-empty so a broken glob cannot pass silently.

### Success Criteria:

#### Automated Verification:

- Repo-wide scan passes: `npm test`
- Adding a temporary English string (e.g. `<p>Save your profile</p>`) to `src/components/Topbar.astro` makes `npm test` fail with that file and line; reverting restores green
- Lint passes: `npm run lint`

---

## Testing Strategy

### Unit Tests:

- Scanner fixtures: English flagged, Polish (incl. short shared words) not flagged, identifiers/classes/URLs ignored, allow-list honoured.
- `plPlural` for 1, 2, 4, 5, 12, 22.
- Pinned Polish wording for every moved disclaimer and for `PROTEIN_GUARD`.

### Integration Tests:

- Repo-wide scan test in `npm test` (CI `build` job).

### Manual Testing Steps:

1. Sign up, trigger each client-side validation message, confirm Polish.
2. Log a dose, check dashboard cycle text, dates and meal plan notice read in Polish.
3. Open profile and taper, submit invalid weight and choose a drug/dose; confirm Polish throughout.

## Performance Considerations

None — copy changes only; the scan runs in milliseconds over ~20 files.

## Migration Notes

None — no schema or data changes.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-17, MS-03)
- Decisions log: `context/changes/polish-screen-copy/decisions.md`
- Lesson: `context/foundation/lessons.md` — "Pin required clinical disclaimer wording with an automated check"
- Pinned wording pattern: `src/lib/services/protein.test.ts:42`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: English-copy scanner

#### Automated

- [x] 1.1 Scanner fixture tests pass: `npm test` — d407748
- [x] 1.2 Lint passes: `npm run lint` — d407748

### Phase 2: Layout, home, navigation and auth screens

#### Automated

- [x] 2.1 Unit tests pass: `npm test` — 6ac7641
- [x] 2.2 Lint passes: `npm run lint` — 6ac7641
- [x] 2.3 Astro type check passes: `npx astro check` — 6ac7641
- [x] 2.4 Public and auth pages serve `lang="pl"`, Polish titles and no listed English phrases (curl) — 6ac7641

#### Manual

- [ ] 2.5 Client-side validation messages on sign-in/sign-up appear in Polish in a browser

### Phase 3: In-app screens, display constants and disclaimers

#### Automated

- [x] 3.1 Unit tests pass, including pinned Polish disclaimer and protein wording: `npm test` — e143452
- [x] 3.2 Lint passes: `npm run lint` — e143452
- [x] 3.3 Astro type check passes: `npx astro check` — e143452
- [x] 3.4 Production build succeeds: `npm run build` — e143452
- [x] 3.5 Signed-in dashboard, profile and taper serve `lang="pl"`, Polish titles and no listed English phrases (curl) — e143452

#### Manual

- [ ] 3.6 Profile form validation and delete-account flow read in Polish in a browser
- [ ] 3.7 Native-speaker review confirms translated clinical disclaimers match the previous meaning

### Phase 4: Repo-wide English-copy gate

#### Automated

- [x] 4.1 Repo-wide scan passes: `npm test` — 6a03284
- [x] 4.2 A temporary English string makes `npm test` fail with its file and line
- [x] 4.3 Lint passes: `npm run lint` — 6a03284
