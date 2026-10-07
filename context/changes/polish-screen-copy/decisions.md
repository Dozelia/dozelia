# Decisions — polish-screen-copy

Auto-answered questions (unattended run).

- plan — Does the complexity assessment (MEDIUM, 6 questions) match expectations? → Recommended budget — about 20 files of copy plus one new automated check; no data model or API changes.
- plan — Client-side validation messages in the auth and profile React forms: translate here or leave to S-18? → Translate here (S-17) — they live in components, the S-17 scan covers components and would fail otherwise; S-18 keeps API routes and Supabase error mapping.
- plan — Welcome page still carries the starter's developer marketing copy: translate literally or replace? → Replace with short Polish Dozelia copy describing only shipped features (dose journal, cycle-day meal plan, therapy exit plan) — a literal translation of "production-ready starter" is still not product copy; no new claims beyond what the app already does.
- plan — What goes on the scan allow-list? → Product and drug names (Dozelia, Ozempic, Mounjaro, Wegovy), units (mg, g, kg, g/kg), the DELETE confirmation token, and proper names/abbreviations in source citations — roadmap S-17 Unknown asks for an explicit, short list.
- plan — Translate the DELETE confirmation token to USUŃ? → Keep DELETE (allow-listed), translate the text around it — the token is an API contract (`src/pages/api/account/delete.ts` z.literal) and a smoke-test input; changing it touches S-18's files in the same wave.
- plan — How is the "fails on new English strings" check built? → Vitest test (runs in CI via `npm test`) scanning page/component sources and the display-copy constants against an English marker-word list minus the allow-list — no new tool or CI step.
- plan — Inline clinical disclaimers on dashboard/taper being re-worded: leave inline or move to pinned constants? → Move to exported constants pinned in unit tests — lessons.md "Pin required clinical disclaimer wording with an automated check".
- plan — Polish wording of existing clinical disclaimers and protein messages → Faithful translation of the existing English meaning, nothing added or removed — contract forbids inventing clinical content; translation keeps meaning and is flagged for human review below.
- plan — Does this phase breakdown look right? → Approve phases — scanner first, copy in two passes, repo-wide gate last so every phase stays green.

## NEEDS HUMAN CHECK

- Native-speaker review of the Polish wording of the clinical disclaimers (dashboard cycle notice, meal-plan notice, taper notice, protein guard / opt-out messages) — faithful-translation check, not new content.

- Phase 2: client-side validation messages on sign-in/sign-up (empty fields, bad email, short password, mismatch) read in Polish in a browser; Welcome.astro copy is new Polish text (not a translation) — native-speaker check.

## FOLLOW-UP

- FOLLOW-UP: S-18 should not re-translate the client-side validation messages in `SignInForm`, `SignUpForm`, `ProfileForm` — S-17 owns them; S-18 owns `src/pages/api/**` and Supabase error mapping (the dashboard/profile `{error}` query-string text stays English until S-18).
- FOLLOW-UP: The DELETE confirmation token stays English; a later change could switch it to USUŃ in component, API schema and `scripts/smoke.mjs` together.

## plan-review (unattended)

- plan-review — F1 scanner false positives on code literals → Fix in plan — scan JS literals only if whitespace/uppercase-start; keeps allow-list short per roadmap.
- plan-review — F2 `drugs.ts` source labels untranslated but scanned → Fix in plan — added to Phase 3; document names kept as published, no new content.
- plan-review — F3 unlisted auth components / `todayInWarsaw` → Fix in plan — added check note and scope exclusion (lessons.md).
- plan-review — Verdict SOUND after fixes; report at reviews/plan-review.md.
- implement — Per-phase execution mode → Delegate to a subagent (Recommended) — keeps context lean
- phase 2 — Manual-confirmation pause → skipped per autonomy contract; 2.5 left unticked (browser-only) — listed under NEEDS HUMAN CHECK.
- phase 2 — Verification env → `npm run dev` exits in this sandbox (workerd), so pages were checked with `npm run build` + `npm run preview --port 4399` against local Supabase (.dev.vars, gitignored). Evidence 2.4: `/`, `/auth/signin`, `/auth/signup`, `/auth/confirm-email` return `lang="pl"`, titles Dozelia / Logowanie / Rejestracja / Sprawdź swoją skrzynkę e-mail, 0 hits for Sign in/Sign up/production-ready/Not signed in.
- phase 3 — Manual-confirmation pause → skipped per autonomy contract; 3.6 and 3.7 left unticked — see NEEDS HUMAN CHECK. Evidence 3.5: signed-in curl on preview (throwaway account, deleted via /api/account/delete → 302 /?deleted=1) shows `lang="pl"`, titles Panel / Profil / Plan zakończenia terapii, 0 hits for Dashboard/Medication/Therapy exit plan/Informational only/Back to dashboard.
- phase 3 — Added `PROTEIN_CARD_NOTES` constant (not in plan) → kept — the two inline protein-card sentences are required disclaimers (lessons.md); content translated only.
- phase 3 — Dashboard numbers use `toLocaleString("pl-PL")` (decimal comma) → kept.

## NEEDS HUMAN CHECK — Polish disclaimer wording (English original → Polish)

- Phase 3 browser items: profile weight validation + delete-account flow read in Polish (3.6); native-speaker review of everything below (3.7).
- MEAL_PLAN_DISCLAIMER (mealplan.ts): "Informational only — not medical advice." → "Tylko informacyjnie — to nie jest porada medyczna." / "This meal plan does not replace advice from a dietitian or doctor. Meal suggestions by cycle phase are general and have not been reviewed by a dietitian. Follow your prescriber's and dietitian's guidance." → "Ten plan posiłków nie zastępuje porady dietetyka ani lekarza. Propozycje posiłków według fazy cyklu mają charakter ogólny i nie zostały zweryfikowane przez dietetyka. Stosuj się do zaleceń lekarza, który przepisał lek, oraz dietetyka."
- CYCLE_DISCLAIMER (cycle.ts): same heading; "Follow your prescriber's instructions." → "Postępuj zgodnie z zaleceniami lekarza, który przepisał lek."
- LONG_GAP_WARNING (cycle.ts): "You have missed several doses. Talk to your doctor before restarting — your dose may need to be adjusted." → "Pominięto kilka dawek. Skonsultuj się z lekarzem przed wznowieniem — dawka może wymagać zmiany."
- TAPER_DISCLAIMER (taper.ts): same heading; "This is a placeholder schedule that has not been confirmed by a clinician. Agree any change to your dose with your prescriber." → "To tymczasowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek."
- PROTEIN_GUARD.lowWeightMessage: "We do not show a protein goal or protein-based meal suggestions for a body weight below 50 kg. Please talk to your doctor or dietitian about how much protein is right for you." → "Nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku przy masie ciała poniżej 50 kg. Porozmawiaj z lekarzem lub dietetykiem o tym, ile białka jest dla Ciebie odpowiednie."
- PROTEIN_GUARD.capNote: "This goal is capped at 2.0 g of protein per kg of your body weight." → "Ten cel jest ograniczony do 2,0 g białka na kg Twojej masy ciała."
- PROTEIN_OPT_OUT.settingLabel: "My doctor has advised a different protein intake (for example because of kidney disease)" → "Mój lekarz zalecił inne spożycie białka (na przykład z powodu choroby nerek)"
- PROTEIN_OPT_OUT.consentStatement: "We store this answer only to hide the protein goal. You can change it at any time." → "Przechowujemy tę odpowiedź wyłącznie po to, aby ukryć cel białkowy. Możesz ją zmienić w dowolnym momencie."
- PROTEIN_OPT_OUT.doctorAdvisedMessage: "You told us your doctor has advised a different protein intake, so we do not show a protein goal or protein-based meal suggestions. Please follow the advice of your doctor or dietitian about how much protein is right for you." → "Z Twojej odpowiedzi wynika, że lekarz zalecił inne spożycie białka, więc nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku. Postępuj zgodnie z zaleceniami lekarza lub dietetyka dotyczącymi tego, ile białka jest dla Ciebie odpowiednie."
- PROTEIN_CARD_NOTES.adjustedWeight: "The sources base this target on adjusted body weight for people with obesity; this app uses your actual weight." → "Źródła opierają ten cel na skorygowanej masie ciała osób z otyłością; ta aplikacja używa Twojej rzeczywistej masy ciała."
- PROTEIN_CARD_NOTES.notReviewed: "This is general guidance from published sources. It has not been reviewed by a dietitian." → "To ogólne wskazówki z opublikowanych źródeł. Nie zostały zweryfikowane przez dietetyka."
- Register check: "lekarz, który przepisał lek" for "prescriber"; "Stop" → "Zakończ" in the taper table; MEAL_PHASE_LABELS (Po wstrzyknięciu / Środek cyklu / Przed kolejną dawką); source labels ("punkt 4.2", "ulotka amerykańska (DailyMed)").
- phase 4 — Scanner false positive on Supabase `.select("weight, goal_weight, …")` column lists → skip comma-separated lowercase identifier lists in non-attribute script literals (fixture added) — code, not copy; no allow-list entry needed.
- phase 4 — Evidence 4.2: appending `<p>Save your profile</p>` to Topbar.astro made `npm test` fail with `src/components/Topbar.astro:34` (save/your/profile); reverted via git checkout. Final: npm test 112 passed, lint 0, astro check 0 errors, build OK.
  FOLLOW-UP: `npm run dev` exits in this sandbox ("Dev server process exited before becoming ready"); verification used build + preview.

## impl-review (unattended, 2026-10-07)

- impl-review — How would you like to proceed? → Triage findings now — the run's triage rule says to fix warnings and record recurring observations.
- impl-review — F1 placeholder → "tymczasowy", adjusted → "zmiany" (WARNING, LOW) → Fix now — "przykładowy harmonogram" and "dawka może wymagać dostosowania" restore the English meaning; pins updated.
- impl-review — F2 "label" → "ulotka" (WARNING, LOW) → Fix now — "informacja o leku" is neutral, because the Ozempic and Wegovy source is the SmPC, not the patient leaflet.
- impl-review — F3 Welcome "historia terapii" claim (WARNING, LOW) → Fix now — the clause is dropped, since the dashboard only shows the latest dose.
- impl-review — F4 stray spaces "profilu , aby" / "( 82,5 kg)" (WARNING, LOW) → Fix differently — prettier-plugin-astro re-inserts the newline after `</a>`. The sentence is now "Ustaw swoją wagę w profilu i zobacz cel białkowy oraz plan posiłków." (same meaning, not clinical), and the protein line is built in the frontmatter.
- impl-review — F5 scanner skips single-word literals in template expressions (WARNING, MEDIUM) → Fix now — literals after `? : { || ?? &&` in children expressions are scanned; fixture added.
- impl-review — F6 manual rows unverified (OBSERVATION; same class in taper-multi-drug F2 and meal-plan-dietitian-notice F1) → Record as lesson + accepted risk.
- impl-review — F7 decimal separator display/parse drift (OBSERVATION; same class in therapy-exit-tapering F2) → Record as lesson, no code change.
- impl-review — F8 to F10 (OBSERVATION, no prior class) → Skip.
- 10x-lesson — Append this lesson? (two entries) → Append — the fields were written from the review findings, because nobody is present to write them.
- ACCEPTED RISK: manual rows 2.5, 3.6 and 3.7, and whether the Polish clinical wording is correct, depend on an external browser, native-speaker and clinician review (roadmap open question 7).
- NEEDS HUMAN CHECK (wording changed in review): TAPER_DISCLAIMER now reads "To przykładowy harmonogram, …"; LONG_GAP_WARNING ends "… dawka może wymagać dostosowania."; the dashboard reads "Zgodnie z informacją o leku {lek} …"; the Mounjaro source is "Mounjaro, amerykańska informacja o leku (DailyMed)"; the weight prompt reads "Ustaw swoją wagę w profilu i zobacz cel białkowy oraz plan posiłków."
- FOLLOW-UP: Scanner coverage gaps (F8): marker words such as error, invalid, loading and submit; `value` on submit inputs; early return on a stray `</tag>`; `config-status.ts` not scanned.
- FOLLOW-UP: The taper page shows doses as "0.25 mg" (dot) while the dashboard uses pl-PL commas (F7). The Welcome card title "Plan wyjścia z terapii" differs from the page title "Plan zakończenia terapii". The pre-existing "Źródło: <a>…</a> ." spacing is unchanged.
