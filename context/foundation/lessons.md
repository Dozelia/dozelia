# Lessons Learned

> Append-only register of recurring rules and patterns. Re-read at start by /10x-frame, /10x-research, /10x-plan, /10x-plan-review, /10x-implement, /10x-impl-review.

## Change SQL check constraints and their TS source together

- **Context**: Any change that adds or removes a value in a set checked both by a Postgres CHECK constraint in `supabase/migrations/` and by a TS tuple/type in `src/lib/` or `src/types.ts` (e.g. drugs, dietary exclusions).
- **Problem**: The two lists drift apart. If only TS is widened, the form accepts a value that the DB rejects with a raw constraint error. If only SQL is widened, the API rejects a value the DB would allow.
- **Rule**: When widening or narrowing an allowed-value set, change the SQL check constraint and its TS source of truth in the same change, and confirm the constraint name in the DB before dropping it.
- **Applies to**: plan, implement, impl-review

## Use todayInWarsaw for every calendar "today"

- **Context**: Any code that needs the current calendar date (cycle day, next-dose-due, dose-date validation, future cycle-day meal plan S-09) in `src/lib/`, `src/pages/` or `src/pages/api/`.
- **Problem**: `new Date()` and the server UTC date are off by one day for Polish users between 00:00 and 02:00 local time, which produced wrong cycle days and rejected same-day doses (drug-aware-cycle-day impl-review F4).
- **Rule**: Derive the current calendar date only via `todayInWarsaw` from `src/lib/services/cycle.ts`; never use `new Date()` or the server UTC date for it.
- **Applies to**: plan, implement, impl-review

## Pin required clinical disclaimer wording with an automated check

- **Context**: Any change that renders a required clinical or safety statement in the UI ("not reviewed by a dietitian", "does not replace a dietitian or doctor", a source link next to a clinical figure), e.g. `src/pages/dashboard.astro` notice and protein card.
- **Problem**: The wording sits only in the `.astro` template and is checked only by a manual curl, so a later edit can silently drop a disclaimer the roadmap requires. Raised twice: meal-plan-dietitian-notice impl-review F2 and protein-rule-sourced impl-review F1.
- **Rule**: Keep required disclaimer and source wording as exported constants in the module that owns the rule, render them from there, and pin them in that module's unit test.
- **Applies to**: plan, implement, impl-review

## Make CI steps install or pin every tool they call

- **Context**: Steps in `.github/workflows/ci.yml` (especially the `smoke` job's database steps) that shell out to a CLI or client such as `supabase`, `pg_prove` or `psql`.
- **Problem**: These steps relied on whatever the runner image or `setup-cli@latest` provides. The tooling could not be verified locally, and a change in the image or a flaky pull turns the job red with no real failure. Raised twice: rls-isolation-proof impl-review F2 (unpinned CLI, pg_prove image pull) and account-deletion-cascade-proof impl-review F1 (`psql` assumed preinstalled).
- **Rule**: Every CI step must call only tools that the job itself installs or pins to a version; never rely on a binary being preinstalled on the runner image.
- **Applies to**: plan, implement, impl-review

## Format decimals with pl-PL for display, but parse only normalized values

- **Context**: Any page, form or API route that shows or accepts a decimal number (weight in `ProfileForm.tsx` / `/api/profile`, taper doses in `taper.astro` / `parseTaperDose`, protein g/kg on the dashboard).
- **Problem**: Display and parsing drift apart. polish-screen-copy impl-review F7: the weight placeholder said "82,5" while `WEIGHT_PATTERN` and the API accepted only "82.5", and the taper page showed "0.25 mg" while the dashboard used commas. therapy-exit-tapering impl-review F2: the string "1.0" was rejected because the dose had to match exactly.
- **Rule**: Render every decimal shown to the user with `toLocaleString("pl-PL")`. Parse only values the browser or server has normalized (a `type="number"` value, or a string normalized before validation), and keep placeholders consistent with what validation accepts.
- **Applies to**: plan, implement, impl-review

## List every unverifiable manual row with its exact steps under NEEDS HUMAN CHECK

- **Context**: Manual-verification rows in a plan's `## Progress` that need a browser, a native speaker or a clinician, especially in unattended runs (e.g. polish-screen-copy 2.5, 3.6, 3.7).
- **Problem**: The rows stay unticked with no record of who must check what, and they resurface as review findings in every slice: taper-multi-drug impl-review F2, meal-plan-dietitian-notice impl-review F1, polish-screen-copy impl-review F6.
- **Rule**: Never tick a manual row you did not verify. For each one, add an entry under `NEEDS HUMAN CHECK` in the change's `decisions.md` with the row ID, the exact steps or text to check, and who must do it (browser user, native speaker, clinician).
- **Applies to**: implement, impl-review

## Fix pre-existing wording-rule violations in a wording change, not in a wording-frozen slice

- **Context**: Redesign or restyle slices whose plan freezes visible wording and proves it with a before/after text capture (e.g. S-25 redesign-profile-and-taper `taper.astro` doses `{dose} mg`), when the touched page already breaks a wording rule from this file such as "Format decimals with pl-PL for display".
- **Problem**: The violation resurfaces in every review of the page (polish-screen-copy impl-review F7, redesign-profile-and-taper impl-review F2), and fixing it inside the redesign would break the empty text diff that proves nothing else changed.
- **Rule**: In a wording-frozen slice, leave pre-existing wording-rule violations untouched, report them in the review, and record a FOLLOW-UP in `decisions.md` that names the file and line for a separate, user-approved wording change.
- **Applies to**: plan, implement, impl-review

## Merge shared variant classes with overrides through cn()

- **Context**: Any `.astro` or `.tsx` that combines `buttonVariants()` / `alertVariants()` (or another cva variant string) with call-site override classes, e.g. `src/components/Topbar.astro`, `Welcome.astro`, `src/pages/auth/confirm-email.astro`, dashboard buttons.
- **Problem**: When two utilities set the same property (`text-sm` vs `text-base`, `ring-[3px]` vs `ring-0`, `dark:bg-*` vs `disabled:bg-*`), the one emitted later in the built CSS wins, not the one written last. The override is silently lost. dashboard-redesign impl-review F2: a disabled dark button kept its destructive fill. redesign-entry-screens impl-review F1: `class:list` kept Topbar buttons at 14 px and stacked a 3 px ring on the focus outline.
- **Rule**: Join variant output and overrides only with `cn()` from `@/lib/utils` (never `class:list` arrays or string concatenation). When an override must beat a variant-prefixed class (`dark:hover:`, `disabled:`), add the same-prefix override too.
- **Applies to**: implement, impl-review

## Prove each pgTAP guard fails when only its own rule is weakened

- **Context**: pgTAP isolation and cascade tests in `supabase/tests/database/` (`rls_isolation.test.sql`, `account_deletion_cascade.test.sql`, `dose_duplicate_guard.test.sql`) and their canaries, whenever a new policy clause, trigger or constraint is added.
- **Problem**: Assertions and canaries pass for a reason other than the rule they claim to prove, so the rule could be removed with the suite still green. rls-isolation-proof plan-review F1 (one canary covered only the select detector), account-deletion-cascade-proof impl-review F3 (vacuous empty check), dose-edit plan-review F1 (WITH CHECK canary vacuous next to an open-update canary) and dose-edit impl-review F2 (the 42501 re-assignment assertion stays green with `with check (true)` because `doses_select_own` also rejects the moved row).
- **Rule**: For every new pgTAP assertion that guards a policy clause, trigger or constraint, weaken only that rule (canary or a recorded local sanity run) and confirm the assertion turns red; if another policy also blocks the case, say so in a test comment instead of claiming the assertion proves the clause.
- **Applies to**: plan, implement, impl-review

## Log the error of every lookup whose null result changes behaviour

- **Context**: Supabase reads in `src/pages/dashboard.astro` and `src/pages/api/` that destructure only `{ data }` (e.g. `latestDoseQuery`, `latestWeightQuery`) where `null` selects a fallback or an error code.
- **Problem**: A network or database failure becomes `null` and the user sees a fallback or a misleading message, with nothing logged. dose-edit impl-review F1: a failed latest-dose lookup showed `dose_invalid`. protein-target-from-log impl-review F1: a failed latest-weight lookup silently used the profile weight for the protein target.
- **Rule**: Destructure `error` from every such lookup and log its code and message; when the fallback feeds a clinical figure, state in the plan that the fallback is deliberate.
- **Applies to**: plan, implement, impl-review

## Cap user-created rows at or below the list that is the only place to act on them

- **Context**: Owner pages that list user-created rows with a capped query and offer the only way to end or delete them (e.g. the "Aktywne linki" list on `src/pages/summary.astro` via `activeSharesQuery`, `ACTIVE_SHARE_LIST_LIMIT = 20`), when creation of those rows is not capped.
- **Problem**: Rows beyond the cap cannot be acted on until newer ones are removed, so a privacy control (ending a leaked share link) silently stops covering the oldest rows. Raised twice: summary-share-link impl-review F2 (link creation uncapped) and summary-share-revoke impl-review F1 (list shows only the 20 newest active links).
- **Rule**: When a capped list is the only place to end or delete a user's rows, cap creation of active rows at or below that list cap (or paginate the list) in the same change.
- **Applies to**: plan, plan-review, implement, impl-review
