<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Every Screen in Polish

- **Plan**: context/changes/polish-screen-copy/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-10-07
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 5 warnings, 5 observations

## Clinical-statement check (git history comparison)

Every moved disclaimer and display constant was compared with its English original on `master` (`dashboard.astro`, `taper.astro`, `protein.ts`, `mealplan.ts`, `drugs.ts`). No clinical statement was added or dropped. Keys, thresholds (1.2 g/kg, 0.83 g/kg, 50 kg, 2.0 g/kg, missed-dose windows) and URLs are unchanged. Three wordings changed the meaning (F1, F2). Everything else is a faithful translation: CYCLE_DISCLAIMER, MEAL_PLAN_DISCLAIMER, PROTEIN_GUARD, PROTEIN_OPT_OUT, PROTEIN_CARD_NOTES, MEAL_PHASE_LABELS, the overdue and missed-window sentences, and the taper table. Whether the Polish is clinically correct is roadmap open question 7, which is outside this review.

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

## Findings

### F1 — Two disclaimer translations change the meaning

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/services/taper.ts:17, src/lib/services/cycle.ts:13
- **Detail**: The plan requires that the meaning stays the same. Two translations shift it:
  - TAPER_DISCLAIMER: "placeholder schedule" became "tymczasowy harmonogram" (temporary schedule). A tapering schedule is temporary by nature, so the "stand-in, not a real schedule" meaning is lost.
  - LONG_GAP_WARNING: "your dose may need to be adjusted" became "dawka może wymagać zmiany" (may need to be changed).
- **Fix**: Use "przykładowy harmonogram" and "dawka może wymagać dostosowania", and update the pins in taper.test.ts and cycle.test.ts.
- **Decision**: FIXED (Fix now)

### F2 — "label" translated as "ulotka" reattributes the missed-dose rule

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dashboard.astro:152,159; src/lib/drugs.ts:22
- **Detail**: The English text says "According to the {drug} label". The Polish text says "Zgodnie z ulotką {drug}". In Polish, "ulotka" means the patient leaflet, a different document from the SmPC (ChPL). For Ozempic and Wegovy, the rule actually comes from SmPC section 4.2. The Mounjaro source label "US label (DailyMed)" became "ulotka amerykańska", which has the same problem.
- **Fix**: Use the neutral "informacja o leku": "Zgodnie z informacją o leku {drug}" and "Mounjaro, amerykańska informacja o leku (DailyMed)".
- **Decision**: FIXED

### F3 — Welcome page claims a therapy-history feature that does not exist

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/components/Welcome.astro:~64
- **Detail**: The welcome text says "…i miej historię terapii w jednym miejscu" ("keep your therapy history in one place"). The dashboard only fetches the latest dose (`.limit(1)`, dashboard.astro:46). The plan contract says "No new product claims beyond existing features".
- **Fix**: Drop the clause and keep only "Zapisuj przyjmowane dawki leku".
- **Decision**: FIXED

### F4 — Stray spaces in rendered dashboard copy

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/dashboard.astro:121-123, 188-189
- **Detail**: Prettier wrapped two lines, and the line breaks now render as spaces: "w profilu , aby zobaczyć…" and "( 82,5 kg)". The English template had neither.
- **Fix**: Keep the comma on the same line as `</a>`, and build the weight text so that the parentheses wrap it with no line break.
- **Decision**: FIXED (fixed differently: prettier-plugin-astro re-inserts the newline after `</a>`, so the sentence was reworded to "…w profilu i zobacz cel białkowy oraz plan posiłków."; the protein line is built in the frontmatter)

### F5 — Scanner skips single-word literals rendered from template expressions

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/copy-scan.ts:374
- **Detail**: The scanner treats JS literals as code, so it skips any literal with no whitespace and no capital letter. That also applies inside `{…}` children expressions. As a result, the exact pattern this slice removed would pass the gate if it came back: `{n === 1 ? "day" : "days"}`.
- **Fix**: Treat a literal inside a children expression as visible text when it is a rendered value, meaning it follows `?`, `:`, `{`, `||`, `??` or `&&`. Comparison operands such as `kind === "goal"` stay skipped. Add fixtures for both cases.
  - Strength: It closes the regression path for the plurals this slice fixed, without growing the allow-list.
  - Tradeoff: It is one more heuristic in the scanner.
  - Confidence: HIGH — the current repo sources contain only Polish rendered literals, and the change is verified by `npm test`.
  - Blind spot: Object-literal values inside children expressions also become visible text. None exist today.
- **Decision**: FIXED

### F6 — Manual rows 2.5, 3.6 and 3.7 are still unverified

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: plan.md Progress 2.5, 3.6, 3.7
- **Detail**: All three are browser-only checks or need a native speaker or clinician, and they are correctly left unticked. Unverified manual rows were also raised in taper-multi-drug F2 and meal-plan-dietitian-notice F1.
- **Fix**: Keep them under NEEDS HUMAN CHECK. They depend on an external reviewer (roadmap open question 7).
- **Decision**: ACCEPTED (decisions.md) + ACCEPTED-AS-RULE: List every unverifiable manual row with its exact steps under NEEDS HUMAN CHECK

### F7 — Decimal separators are inconsistent between display and input

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/profile/ProfileForm.tsx:103; src/pages/taper.astro:86,116
- **Detail**: Separators do not match across the app:
  - The weight placeholder shows "82,5", but `WEIGHT_PATTERN` and `/api/profile` accept only a dot. It works only because `type="number"` normalizes the value, which depends on the browser locale.
  - The taper page shows "0.25 mg" while the dashboard shows commas.
  - therapy-exit-tapering F2 ("1.0" rejected) is the same class: number-string formatting versus parsing.
- **Fix**: Skipped here. The class is recorded as a lesson.
- **Decision**: ACCEPTED-AS-RULE: Format decimals with pl-PL for display, but parse only normalized values

### F8 — Scanner coverage gaps

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/copy-scan.ts, src/lib/copy-scan.repo.test.ts:15
- **Detail**: Several gaps let English through:
  - Common UI words such as error, invalid, loading and submit are not marker words.
  - `value` on submit inputs is never scanned.
  - A stray top-level `</tag>` stops the scan early.
  - `config-status.ts` is not in the scan list.
  - None of these occurs in the current sources.
- **Fix**: Extend the markers and the file list in a later change.
- **Decision**: SKIPPED

### F9 — plPlural assumes integers and the nominative case

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/utils.ts:11; src/pages/dashboard.astro:153
- **Detail**: Two cases would read wrong, but neither can occur with today's values:
  - With 1.5, `Intl.PluralRules` picks the `many` form.
  - "w ciągu 1 dzień" should be the genitive "1 dnia".
  - Every caller passes integers, and `windowDays` is 4 or 5 for every drug.
- **Fix**: Document integer-only input and add a genitive form if the windows ever change.
- **Decision**: SKIPPED

### F10 — Minor copy consistency

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/Welcome.astro, src/components/Topbar.astro, src/pages/dashboard.astro:196
- **Detail**: Three small inconsistencies:
  - The Welcome card says "Plan wyjścia z terapii", but the page title is "Plan zakończenia terapii".
  - "Nie jesteś zalogowany" uses the masculine form.
  - The dashboard shows `{grams}g` with no space.
- **Fix**: Align the wording during the native-speaker review.
- **Decision**: SKIPPED

## Triage Summary

- Fixed: F1, F2, F3, F4 (fixed differently), F5 (5)
- Rule: F6 (+ accepted risk), F7 (2)
- Skipped: F8, F9, F10 (3)
