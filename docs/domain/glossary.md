---
name: glossary
type: glossary
description: >
  Ubiquitous language of Dozelia (GLP-1 therapy companion). Read first whenever a ticket, PRD or conversation uses a
  business term, and before naming anything in code: maps each Polish business name to the names used in code, routes and
  the database, and lists the names not to use.
owner: lukaszgolojuch
last_verified: 2026-12-06
related: []
---

# Glossary

One row per term. The business term is written as the product and its users say it, in Polish. Code names are written exactly as they appear in the code.

- When a name in the code differs from the term, the term wins in new code. Renaming old code is a separate decision.
- No concept notes exist yet, so the Note column is empty.
- **Not** lists the names that mean the same thing, plus the other meanings of an overloaded word.

## Dose journal and therapy cycle

| Business term                  | Code / API / DB names                                                                                    | Note | Meaning in one line                                                                                  | Not                                                        |
| ------------------------------ | -------------------------------------------------------------------------------------------------------- | ---- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| dawka                          | `Dose`, table `doses` (`drug`, `dose_date`), `POST /api/doses`, `/api/doses/update`, `/api/doses/delete` | —    | One logged injection: drug and date, with no amount                                                  | "wpis dawki" in new copy; never "dose" for an amount in mg |
| siła dawki                     | `TaperStep.doseMg`, `/taper?dose=`                                                                       | —    | The amount in mg, used only by the taper screen and never stored                                     | "dawka" alone, `dose`                                      |
| lek                            | `Drug`, `DRUGS`, `DRUG_LABELS`, check `doses.drug in ('ozempic','mounjaro','wegovy')`                    | —    | One of Ozempic, Mounjaro, Wegovy                                                                     | medication, product                                        |
| dzień cyklu terapii            | `DoseCycleStatus.cycleDay`, `doseCycleStatus`                                                            | —    | Days since the latest dose, plus one; never wraps back to 1                                          | day-of-week; "Dzień 1" after a reset                       |
| stan cyklu                     | `DoseCycleStatus.state`: `on_track`, `due_today`, `overdue`, `missed`                                    | —    | Whether the next dose is ahead, due, late but inside the window, or missed                           | late, skipped, pending                                     |
| okno pominiętej dawki          | `missedDoseWindowDays` in `DRUG_CYCLE_RULES`                                                             | —    | Days after the due date in which a late dose still counts (5 for Ozempic and Wegovy, 4 for Mounjaro) | grace period                                               |
| długa przerwa                  | `longGap`, `LONG_GAP_WARNING`                                                                            | —    | Two or more missed doses, which shows a doctor note                                                  | pause, break                                               |
| historia dawek                 | `doseHistoryQuery`, `DOSE_HISTORY_LIMIT` (52)                                                            | —    | The newest 52 doses, newest first                                                                    | "history" without saying whose                             |
| przypomnienie o kolejnej dawce | _missing in code_                                                                                        | —    | A reminder that the next dose is due (PRD FR-005, parked)                                            | notification                                               |

## Nutrition plan

| Business term                         | Code / API / DB names                                                                                          | Note | Meaning in one line                                                              | Not                                                   |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---- | -------------------------------------------------------------------------------- | ----------------------------------------------------- |
| jadłospis                             | `filterMeals`, `mealplan`; UI "Posiłki na dziś"                                                                | —    | Today's list of meals for the cycle phase, the exclusions and nausea             | "plan" alone, diet                                    |
| posiłek                               | `Meal`, table `meals` (`protein_g`, `dietary_tags`, `nausea_friendly`)                                         | —    | A catalogue meal                                                                 | recipe, dish                                          |
| faza posiłków                         | `MealPhase`: `post_injection`, `mid_cycle`, `pre_next_dose`                                                    | —    | Meal rules chosen from the cycle day (1–2, 3–5, 6+)                              | stage                                                 |
| cel białka                            | `ProteinTarget`, `proteinTargetForProfile`, `PROTEIN_RULE`, `PROTEIN_GUARD`                                    | —    | The daily protein target in grams: 1.2 g/kg, capped at 2.0 g/kg                  | protein goal in new code; calorie target; "cel" alone |
| cel wstrzymany                        | `kind: "withheld"`, reasons `low_weight`, `doctor_advised`                                                     | —    | No target is shown: weight below 50 kg, or the doctor opt-out (the opt-out wins) | zero target, disabled                                 |
| „lekarz zalecił inne spożycie białka" | `profiles.doctor_advised_different_protein`, `PROTEIN_OPT_OUT`                                                 | —    | A profile flag that switches the target off; it stores no diagnosis              | kidney flag, CKD, condition                           |
| wykluczenia żywieniowe                | `profiles.dietary_exclusions`, `DietaryExclusion`: `lactose_intolerance`, `vegetarian`, `vegan`, `gluten_free` | —    | Diets or intolerances in the profile that narrow the meals                       | "Wykluczenia dietetyczne" in new copy, allergies      |
| tag diety posiłku                     | `meals.dietary_tags`                                                                                           | —    | The diets a meal suits (a `vegan` tag means the meal is vegan)                   | exclusion, "contains"                                 |
| „dziś nudności"                       | `NauseaToggleSchema`, `POST /api/nausea`, `DashboardData.nausea`                                               | —    | The user marks today as a nausea day, so only light meals are shown              | sick mode                                             |
| wariant lekkostrawny                  | `meals.nausea_friendly`                                                                                        | —    | A meal suitable on a nausea day                                                  | light diet, bland                                     |
| profil                                | `Profile`, table `profiles`, `/profile`, `POST /api/profile`                                                   | —    | The user's weight, goal weight, exclusions and opt-out                           | settings, account                                     |

## Measurements and symptoms

| Business term       | Code / API / DB names                                                                             | Note | Meaning in one line                                               | Not                                 |
| ------------------- | ------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------- | ----------------------------------- |
| wpis wagi           | `WeightEntry`, table `weight_entries` (`entry_date`, `weight_kg`), `/weight`, `POST /api/weights` | —    | One dated measurement, 30–300 kg, at most one per day             | "pomiar" in code; profile weight    |
| waga w profilu      | `profiles.weight`                                                                                 | —    | The weight typed into the profile; only a fallback                | current weight                      |
| waga do celu białka | `effectiveWeight` (`source: "log" \| "profile"`)                                                  | —    | The latest weight entry, or the profile weight when there is none | "weight" alone                      |
| cel wagowy          | `profiles.goal_weight`                                                                            | —    | The goal weight; stored, but nothing reads it                     | target (that is the protein target) |
| dzień z nudnościami | table `nausea_days` (`day_date`)                                                                  | —    | A saved nausea day, for today in Warsaw only                      | symptom, episode                    |
| nudności po dawce   | `nauseaDaysAfterDose`, `NAUSEA_WINDOW_DAYS` (7)                                                   | —    | Nausea days counted from a dose until the next dose, at most 7    | side effect (implies a cause)       |

## Taper plan

| Business term          | Code / API / DB names                            | Note | Meaning in one line                                                                                   | Not                                                                                |
| ---------------------- | ------------------------------------------------ | ---- | ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| plan wyjścia z terapii | `taperScheduleFor`, `TAPER_LADDERS_MG`, `/taper` | —    | A static schedule stepping the dose down every 4 weeks; a placeholder that no clinician has confirmed | "Plan zakończenia terapii" and "Plan zmniejszania dawki" until one name is decided |

## Doctor reporting and sharing

| Business term            | Code / API / DB names                                                                             | Note | Meaning in one line                                                             | Not                                |
| ------------------------ | ------------------------------------------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------- | ---------------------------------- |
| podsumowanie dla lekarza | `/summary`                                                                                        | —    | The owner's printable page of doses, weights and nausea days                    | report                             |
| widok udostępniony       | `shared_summary(p_token)`, `/shared/[token]`, `SharedSummary`; UI "Podsumowanie terapii pacjenta" | —    | What a doctor sees through a token: facts only, no identity                     | summary (that is the owner's page) |
| link do udostępnienia    | table `summary_shares` (`token_hash`, `lifetime_days`, `expires_at`, `revoked_at`), `ActiveShare` | —    | A token link to the summary, lasting 1, 7 or 14 days                            | invite, public URL                 |
| zakończenie linku        | `revoked_at`, `POST /api/summary/shares/revoke`; UI "Zakończ link"                                | —    | The owner ends a link early; it cannot be undone                                | delete, deactivate                 |
| zgoda                    | form field `consent`                                                                              | —    | Explicit consent before a link is created; checked, not stored                  | terms, agreement                   |
| eksport CSV              | `GET /api/summary/export`, `buildSummaryCsv`                                                      | —    | One row per dose, weight or nausea day (`rodzaj;data;lek;waga_kg`)              | backup, dump                       |
| oś czasu                 | `/timeline`, `buildTimeline`                                                                      | —    | Doses, weights and nausea days in one date-ordered list, with no causes claimed | history, feed                      |

## Account and access

| Business term  | Code / API / DB names                                          | Note | Meaning in one line                                                                  | Not                     |
| -------------- | -------------------------------------------------------------- | ---- | ------------------------------------------------------------------------------------ | ----------------------- |
| konto          | `auth.users`, `POST /api/account/delete`, `App.Locals.user`    | —    | A sign-in identity; deleting it removes every row (cascade)                          | profile                 |
| dane zdrowotne | _missing in code_ (enforced per table by RLS `*_own` policies) | —    | Doses, weights, exclusions and nausea days: owner-only, never shared without consent | user data               |
| Admin          | _missing in code_                                              | —    | May review and disable accounts (PRD role, parked)                                   | moderator, service role |
| dzisiaj        | `todayInWarsaw`                                                | —    | The calendar date in Europe/Warsaw                                                   | `new Date()`, UTC today |
| zastrzeżenie   | `CYCLE_DISCLAIMER`, `MEAL_PLAN_DISCLAIMER`, `TAPER_DISCLAIMER` | —    | The required notice "Tylko informacyjnie — to nie jest porada medyczna."             | footer, tip             |

## Sources

- Business terms and definitions: `context/foundation/prd.md`, `context/foundation/protein-rule-sources.md`, `context/foundation/roadmap.md` and archived plan briefs. Each is cited per term with `file:line` in `context/domain/domain-distillation.md` (Ubiquitous language, T-01…T-33).
- Code names: verified in code on 2026-12-06. Citations are in the same report and in `context/domain/evidence/2-code-language.md`.
- The taper screen title is still undecided: question Q-08 and drift row D-11 in the report.
