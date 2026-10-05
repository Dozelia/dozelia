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
