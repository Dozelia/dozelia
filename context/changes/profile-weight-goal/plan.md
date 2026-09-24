# Profile Weight and Goal Weight Implementation Plan

## Overview

Let a signed-in user view and set their weight and optional goal weight on a new `/profile` page. This is the roadmap's S-01: it turns the already-migrated `profiles.weight`/`goal_weight` columns (F-01) into a real, user-facing input, which is the concrete number the north star's (S-03) daily protein-target calculation needs instead of a placeholder.

## Current State Analysis

- F-01 (`profile-domain-foundation`) already landed and is archived: `public.profiles(weight numeric(5,2), goal_weight numeric(5,2), dietary_exclusions text[])` exists, RLS is scoped to `auth.uid() = id`, and a signup trigger auto-provisions one row per user (`context/archive/2026-09-24-profile-domain-foundation/plan.md`).
- `src/types.ts` already exports `Profile` with `weight: number | null; goal_weight: number | null` — no type changes needed.
- No `/profile` route or profile-editing UI exists anywhere in the repo. `src/pages/dashboard.astro` is the only protected page today, and it's a welcome + sign-out stub.
- The codebase has one established form convention, used twice (`src/pages/auth/{signin,signup}.astro` + `src/components/auth/{SignInForm,SignUpForm}.tsx`): a React island with local `useState` validation, a native `<form method="POST" action="/api/...">`, and the API route redirecting back with `?error=...` on failure.
- `src/middleware.ts:5` — `const PROTECTED_ROUTES = ["/dashboard"];` — needs `/profile` added; the middleware itself already runs on every request regardless of whether a page exists at that path.
- No `zod` dependency exists yet, despite `CLAUDE.md` naming it as the API-route validation convention — `signin.ts`/`signup.ts` predate that convention and just read `FormData` fields as-is.

### Key Discoveries:

- `src/pages/api/auth/signin.ts:1-19` — canonical redirect-with-error-query-param API route pattern to replicate for `/api/profile`.
- `src/lib/supabase.ts:5` — `createClient(headers, cookies)` returns a request-scoped, RLS-respecting Supabase client, or `null` when Supabase env vars are unset (existing routes handle the `null` case by redirecting with an error).
- `src/components/auth/FormField.tsx:8-20` — already generic (`type` prop defaults to `"text"`), so `type="number"` needs no changes to the shared component.

## Desired End State

A signed-in user can visit `/profile`, see their current weight and goal weight (blank on a fresh account), submit new values within a 30–300 kg / 1-decimal-place range, and see them persisted and reflected after a page refresh. Out-of-range or malformed input is rejected with a visible error and does not change the stored row. Verified by direct database inspection and manual click-through — this repo has no automated test runner beyond ESLint/`astro check` today.

## What We're NOT Doing

- No dietary-exclusions UI — that's S-02, which may extend this same `/profile` page later.
- No JSON API or client-side `fetch()` — reusing the existing redirect + query-param convention rather than introducing a new one for a two-field form.
- No new test framework/runner — none exists in this repo today; introducing one is out of scope for this slice.
- No unit conversion — kg only, matching F-01's decision.
- No relational constraint between `weight` and `goal_weight` (e.g. requiring `goal_weight < weight`) — the PRD doesn't state a loss-only direction, and this therapy also covers muscle-mass protection, so both fields are independently bounded numbers with no cross-field rule.

## Implementation Approach

Two phases, mirroring the codebase's `backend → API → UI` pattern (the data model itself is already done via F-01): first the API route and the validation it enforces, then the page and form that drive it. This isolates the validation boundary — which is the only genuinely new logic here — from the UI, which is a straight copy of an existing pattern.

## Critical Implementation Details

**Decimal precision validation**: zod's `.multipleOf(0.1)` is unreliable for this because `72.3 % 0.1` isn't exactly zero in IEEE-754 floating point — it can spuriously reject valid one-decimal values. Validate the raw string with a regex (`/^\d{1,3}(\.\d)?$/`) before coercing to a number, not `multipleOf` on the coerced value.

## Phase 1: Profile update API route

### Overview

Add the `zod` dependency and a `POST /api/profile` route that validates and persists `weight`/`goal_weight` for the current user, then protect the new `/profile` path in middleware.

### Changes Required:

#### 1. Add zod dependency

**File**: `package.json`

**Intent**: This route is the first in the repo to need real validation beyond "is this field present" — a natural point to start following `CLAUDE.md`'s stated ("validate input with zod") convention that `signin.ts`/`signup.ts` predate.

**Contract**: `npm install zod` adds `zod` to `dependencies`.

#### 2. Profile update API route

**File**: `src/pages/api/profile.ts`

**Intent**: Validate and persist `weight`/`goal_weight` for `context.locals.user`, then redirect back to `/profile` with a success or error signal — the same redirect-with-query-param shape as `signin.ts`/`signup.ts`.

**Contract**: `export const prerender = false; export const POST: APIRoute`. Reads `weight` and `goal_weight` from `request.formData()` (`goal_weight` may be an empty string, treated as `null`). Both fields share one zod schema: required/optional numeric string, 30–300 inclusive, at most 1 decimal place (see Critical Implementation Details above for why `multipleOf` isn't used):

```ts
const decimalKg = z
  .string()
  .regex(/^\d{1,3}(\.\d)?$/, "Enter a number with at most 1 decimal place")
  .transform(Number)
  .pipe(z.number().min(30).max(300));

const ProfileUpdateSchema = z.object({
  weight: decimalKg,
  goal_weight: z.union([z.literal(""), decimalKg]),
});
```

On validation failure, unconfigured Supabase, missing session, or a DB error, redirect to `/profile?error=<message>`. On success, call `.from("profiles").update({ weight, goal_weight }).eq("id", user.id)` on the request-scoped client (RLS already scopes this to the caller's own row) and redirect to `/profile?success=1`.

#### 3. Protect `/profile` in middleware

**File**: `src/middleware.ts`

**Intent**: `/profile` must redirect an unauthenticated visitor to sign-in, exactly like `/dashboard` does today.

**Contract**: Add `"/profile"` to the `PROTECTED_ROUTES` array (line 5).

### Success Criteria:

#### Automated Verification:

- `npm run lint` passes
- `npx astro check` passes

#### Manual Verification:

- Sign in via `/auth/signin` in the browser, then from the browser devtools console on any page run `fetch('/api/profile', {method:'POST', body:new URLSearchParams({weight:'72.5', goal_weight:''})})` — confirm the response's final URL is `/profile?success=1` and, via Supabase Studio or `psql`, that `profiles.weight` is `72.5` and `goal_weight` is `null` for that user
- Repeat with `{weight:'350', goal_weight:''}` — confirm the response redirects to `/profile?error=...` and the stored `weight` is still `72.5` (unchanged)
- Repeat with `{weight:'72.5', goal_weight:'45.67'}` (2 decimals) — confirm rejection with a visible error and `goal_weight` remains unchanged
- With no session (signed out or incognito), request `/profile` directly — confirm a redirect to `/auth/signin` (middleware covers this route already, even though the page itself lands in Phase 2)

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful before proceeding to the next phase.

---

## Phase 2: Profile page, form UI, and dashboard nav link

### Overview

Add the `/profile` page (pre-filled from the stored row), a `ProfileForm` React island following the existing auth-form pattern, and a link to reach it from the dashboard.

### Changes Required:

#### 1. Profile page

**File**: `src/pages/profile.astro`

**Intent**: Protected page that fetches the current user's profile server-side (so the form loads pre-filled) and reads `success`/`error` from query params for the form's feedback banners.

**Contract**: Server-side, calls `.from("profiles").select("weight, goal_weight").eq("id", user.id).single()` on the request-scoped client and passes `weight`, `goalWeight`, `success` (from `?success=1`), and `error` (from `?error=...`) as props to `<ProfileForm client:load ... />`.

#### 2. ProfileForm component

**File**: `src/components/profile/ProfileForm.tsx`

**Intent**: React island form for `weight`/`goal_weight`, reusing `FormField`/`SubmitButton`/`ServerError` from `src/components/auth/*` exactly as `SignInForm` does. Client-side validation mirrors the server's 30–300/1-decimal rule for fast feedback; the server route remains the actual boundary.

**Contract**: `interface Props { weight: number | null; goalWeight: number | null; success?: boolean; error?: string | null }`. Renders `<form method="POST" action="/api/profile">` with two `FormField`s (`type="number" step="0.1" min="30" max="300"`, values seeded from props), a small inline success message when `success` is true, `<ServerError message={error} />`, and a `SubmitButton`.

#### 3. Dashboard nav link

**File**: `src/pages/dashboard.astro`

**Intent**: Give the user a way to reach the new page.

**Contract**: Add an `<a href="/profile">Edit profile</a>` link near the existing sign-out form.

### Success Criteria:

#### Automated Verification:

- `npx astro check` passes
- `npm run lint` passes

#### Manual Verification:

- Visiting `/profile` while signed in shows the form pre-filled with the values stored during Phase 1's verification (or blank on a fresh account that never went through Phase 1)
- Submitting valid values (e.g. `weight=68.0`, `goal_weight=65.0`) shows a success message and the new values persist after a page refresh
- Submitting `weight=350` shows a visible inline error and the previously stored value is unchanged after refresh
- The "Edit profile" link on `/dashboard` navigates to `/profile`

**Implementation Note**: After completing this phase and all automated verification passes, pause here for manual confirmation from the human that the manual testing was successful.

---

## Testing Strategy

### Unit Tests:

- None — this repo has no test runner beyond ESLint/`astro check` (per `CLAUDE.md`'s Commands list). Validation correctness is covered by the manual boundary checks above, matching the precedent F-01 set for its own business-rule-bearing CHECK constraint.

### Integration Tests:

- `npm run smoke` remains the existing black-box, auth-only script (signup/signin/signout via `fetch`) and is not extended here — the profile flow has no automated integration coverage in this MVP phase.

### Manual Testing Steps:

1. Sign in, then use the browser-console `fetch` calls in Phase 1's Manual Verification to exercise the validation boundary directly (valid, out-of-range, and bad-precision inputs).
2. Visit `/profile`, confirm the form is pre-filled with whatever Phase 1's `fetch` calls last stored.
3. Submit a valid update through the actual form and confirm the success message plus persistence after refresh.
4. Submit an out-of-range value through the actual form and confirm the inline error plus that the stored value is unchanged.
5. Sign out (or use incognito) and confirm `/profile` redirects to `/auth/signin`.

## Performance Considerations

None — a single-row update/select by primary key.

## Migration Notes

None — F-01 already created `weight`/`goal_weight`; this change only reads and writes them, no schema change.

## References

- PRD: `context/foundation/prd.md` (FR-009)
- Roadmap: `context/foundation/roadmap.md` (S-01)
- Foundation this slice builds on: `context/archive/2026-09-24-profile-domain-foundation/plan.md` (`profiles` table contract, `Profile` type)
- Existing form pattern to replicate: `src/components/auth/SignInForm.tsx`, `FormField.tsx`, `SubmitButton.tsx`, `ServerError.tsx`
- Existing API route convention: `src/pages/api/auth/signin.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Profile update API route

#### Automated

- [x] 1.1 `npm run lint` passes — db4434c
- [x] 1.2 `npx astro check` passes — db4434c

#### Manual

- [x] 1.3 Browser-console `fetch` with valid weight/empty goal_weight updates the row correctly — db4434c
- [x] 1.4 Out-of-range weight (350) is rejected and the stored row is unchanged — db4434c
- [x] 1.5 Bad-precision goal_weight (45.67) is rejected and the stored row is unchanged — db4434c
- [x] 1.6 Unauthenticated request to `/profile` redirects to `/auth/signin` — db4434c

### Phase 2: Profile page, form UI, and dashboard nav link

#### Automated

- [x] 2.1 `npx astro check` passes — f752703
- [x] 2.2 `npm run lint` passes — f752703

#### Manual

- [x] 2.3 `/profile` shows the form pre-filled with the current stored values — f752703
- [x] 2.4 Valid submission shows a success message and persists after refresh — f752703
- [x] 2.5 Out-of-range submission shows an inline error and the stored value is unchanged after refresh — f752703
- [x] 2.6 "Edit profile" link on `/dashboard` navigates to `/profile` — f752703
