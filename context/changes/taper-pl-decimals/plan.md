# pl-PL Decimals on the Tapering Page Implementation Plan

## Overview

Roadmap slice S-32 (PRD ref MS-01): the tapering page `/taper` shows doses with a dot ("0.25 mg"). Polish users must see a decimal comma ("0,25 mg"), as the wording rule in `context/foundation/lessons.md` ("Format decimals with pl-PL for display, but parse only normalized values") requires. Only the visible text changes; the dose select's option `value` and the `dose` query parameter keep the dot form that `parseTaperDose` reads.

## Current State Analysis

- `src/pages/taper.astro:84` renders each dose option as `{dose} mg` → "0.25 mg", "2.5 mg", "1.7 mg".
- `src/pages/taper.astro:123` renders each schedule row as `` `${step.doseMg} mg, raz w tygodniu` `` → "0.25 mg, raz w tygodniu".
- `src/pages/taper.astro:83` sets the option `value={String(dose)}` → "0.25"; `parseTaperDose` (`src/lib/services/taper.ts:25`) matches `String(dose) === raw`, so the value must stay in the dot form.
- Decimal ladder values (`src/lib/services/taper.ts:6-11`): ozempic 0.25 / 0.5; mounjaro 2.5 / 7.5 / 12.5; wegovy 0.25 / 0.5 / 1.7 / 2.4. Integers (1, 2, 5, 10, 15) render identically in both locales.
- pl-PL number formatting already ships in production: `src/pages/dashboard.astro:107` (`value.toLocaleString("pl-PL")`), so the Cloudflare workerd runtime has the locale data.
- `src/lib/utils.ts` already hosts the shared pl-PL helper `plPlural` with tests in `src/lib/utils.test.ts`.
- `src/lib/services/taper.test.ts` pins only `TAPER_DISCLAIMER`; `parseTaperDose` has no test.
- `/taper` is a protected route (`src/middleware.ts:4`); seeing the page needs a signed-in session.

## Desired End State

On `/taper`, every dose the user reads — the dose select options and the "Dawka" column of the schedule — uses a pl-PL decimal comma ("0,25 mg", "12,5 mg, raz w tygodniu"). Option `value` attributes and the `dose` query parameter stay "0.25" etc., so existing links and the GET form keep working. All other page text is byte-identical.

### Key Discoveries:

- Display sites: `src/pages/taper.astro:84` and `src/pages/taper.astro:123` (the only two places a number is printed on the page).
- Parse contract to keep: `src/pages/taper.astro:83` (`value={String(dose)}`) ↔ `src/lib/services/taper.ts:25`.
- Pattern to follow: `src/lib/utils.ts` `plPlural` (shared pl-PL helper) and `src/pages/dashboard.astro:107` (`toLocaleString("pl-PL")`).

## What We're NOT Doing

- Not changing option `value`s, the `dose` query parameter, `parseTaperDose`, `taperScheduleFor` or the ladders.
- Not changing any other wording on the page (labels, headings, disclaimer, "Tygodnie", "Od tygodnia", "Zakończ").
- Not migrating `dashboard.astro`'s local `formatNumber` to the new helper (recorded as FOLLOW-UP in `decisions.md`).
- Not adding a repo-wide "dot decimal" scan or browser end-to-end tests.
- Not touching other pages (profile weight, dashboard protein) — they already use pl-PL formatting.

## Implementation Approach

Add one pure, tested helper `formatPlDecimal(value: number): string` to `src/lib/utils.ts` that returns `value.toLocaleString("pl-PL")`, and use it at the two display sites in `taper.astro`. Pin the behaviour in unit tests over every ladder value, and pin the dot-form parse contract with a `parseTaperDose` round-trip test. Prove "nothing else changed" with a before/after text capture of the rendered page.

## Phase 1: Format taper doses with pl-PL decimals

### Overview

Introduce the shared formatter, switch both display sites to it, and add tests that hold the display/parse split.

### Changes Required:

#### 1. Shared pl-PL decimal formatter

**File**: `src/lib/utils.ts`

**Intent**: Add a shared helper so every page renders decimals the same Polish way instead of repeating inline `toLocaleString` calls.

**Contract**: `export function formatPlDecimal(value: number): string` — returns `value.toLocaleString("pl-PL")` (e.g. `0.25 → "0,25"`, `12.5 → "12,5"`, `2 → "2"`). Short JSDoc in the style of `plPlural`.

#### 2. Formatter tests

**File**: `src/lib/utils.test.ts`

**Intent**: Pin the comma output and that integers stay unchanged.

**Contract**: New `describe("formatPlDecimal")` asserting `0.25 → "0,25"`, `0.5 → "0,5"`, `1.7 → "1,7"`, `2.4 → "2,4"`, `12.5 → "12,5"`, `2 → "2"`, `15 → "15"`.

#### 3. Taper page display sites

**File**: `src/pages/taper.astro`

**Intent**: Render the dose option text and the schedule dose cell through `formatPlDecimal`; keep the option `value` as `String(dose)`.

**Contract**:

- line 84: `{dose} mg` → `{formatPlDecimal(dose)} mg`
- line 123: `` `${step.doseMg} mg, raz w tygodniu` `` → `` `${formatPlDecimal(step.doseMg)} mg, raz w tygodniu` ``
- line 83 `value={String(dose)}` unchanged; import `formatPlDecimal` from `@/lib/utils`.

#### 4. Taper parse/display contract tests

**File**: `src/lib/services/taper.test.ts`

**Intent**: Prove the dot form still parses for every ladder value (so option values and existing `?dose=` links keep working) and that the comma form is not what the parser reads.

**Contract**: New `describe("parseTaperDose")`: for every drug in `DRUGS` and every dose in `TAPER_LADDERS_MG[drug]`, `parseTaperDose(drug, String(dose)) === dose`; and `parseTaperDose("ozempic", "0,25") === null`. Also assert every ladder value formats via `formatPlDecimal` without a "." (comma form for decimals).

### Success Criteria:

#### Automated Verification:

- Unit tests pass, including the new `formatPlDecimal` and `parseTaperDose` cases: `npm test`
- Lint passes: `npm run lint`
- Astro type check passes: `npx astro check`
- Production build passes: `npm run build`
- No dot-decimal dose text remains in the page template: `grep -nE '\{dose\} mg|\$\{step\.doseMg\} mg' src/pages/taper.astro` returns nothing

#### Manual Verification:

- Signed in, `/taper?drug=ozempic&dose=0.25` HTML (curl with a session cookie against `npm run dev`/`preview`) shows option text "0,25 mg" with `value="0.25"`, and the schedule cell "0,25 mg, raz w tygodniu"
- Signed in, `/taper?drug=mounjaro&dose=12.5` shows "12,5 mg, raz w tygodniu", "7,5 mg, raz w tygodniu", "2,5 mg, raz w tygodniu" and the 12,5 option selected
- Before/after text capture of `/taper?drug=wegovy&dose=2.4` differs only in decimal separators (every other word byte-identical)
- In a browser, choosing a dose in the select and submitting "Pokaż harmonogram" still loads the matching schedule (URL keeps `dose=0.25`-style value)

**Implementation Note**: After automated verification passes, verify the curl-able manual rows yourself and record the evidence in `decisions.md`; list the browser-only row under NEEDS HUMAN CHECK.

---

## Testing Strategy

### Unit Tests:

- `formatPlDecimal`: decimal values get a comma, integers unchanged.
- `parseTaperDose`: every ladder value round-trips through `String(dose)`; the comma form is rejected (proves display and parse stay separate).

### Integration Tests:

- None new; the curl checks above exercise the rendered page.

### Manual Testing Steps:

1. Sign up/in locally (local Supabase), open `/taper?drug=ozempic&dose=0.25`, confirm "0,25 mg" in the select and schedule.
2. Open `/taper?drug=mounjaro&dose=12.5`, confirm all three decimal rows use commas.
3. Compare text of `/taper?drug=wegovy&dose=2.4` captured before and after the change.
4. In a browser, pick a dose and submit the form; confirm the schedule loads.

## Performance Considerations

None — a handful of `toLocaleString` calls per SSR render.

## Migration Notes

None — no data or URL format change.

## References

- Roadmap slice: `context/foundation/roadmap.md` (S-32, MS-01)
- Rule: `context/foundation/lessons.md` — "Format decimals with pl-PL for display, but parse only normalized values"
- Similar implementation: `src/pages/dashboard.astro:107`, `src/lib/utils.ts` (`plPlural`)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Format taper doses with pl-PL decimals

#### Automated

- [x] 1.1 Unit tests pass, including the new `formatPlDecimal` and `parseTaperDose` cases: `npm test` — 3f9a472
- [x] 1.2 Lint passes: `npm run lint` — 3f9a472
- [x] 1.3 Astro type check passes: `npx astro check` — 3f9a472
- [x] 1.4 Production build passes: `npm run build` — 3f9a472
- [x] 1.5 No dot-decimal dose text remains in the page template: `grep -nE '\{dose\} mg|\$\{step\.doseMg\} mg' src/pages/taper.astro` returns nothing — 3f9a472

#### Manual

- [x] 1.6 Signed in, `/taper?drug=ozempic&dose=0.25` HTML shows option text "0,25 mg" with `value="0.25"`, and the schedule cell "0,25 mg, raz w tygodniu" — 3f9a472
- [x] 1.7 Signed in, `/taper?drug=mounjaro&dose=12.5` shows "12,5 mg, raz w tygodniu", "7,5 mg, raz w tygodniu", "2,5 mg, raz w tygodniu" and the 12,5 option selected — 3f9a472
- [x] 1.8 Before/after text capture of `/taper?drug=wegovy&dose=2.4` differs only in decimal separators — 3f9a472
- [ ] 1.9 In a browser, choosing a dose and submitting "Pokaż harmonogram" still loads the matching schedule
