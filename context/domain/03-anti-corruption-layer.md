---
title: "Supabase behind narrow domain ports: an anti-corruption layer for data access and auth"
created: 2026-12-06
type: refactor-plan
inputs:
  - context/domain/domain-distillation.md
  - context/domain/02-invariant-aggregate-refactor.md
---

# Supabase behind narrow domain ports

A refactor **plan**. No production code changes here.

## 0. Context

- **What the stack documents say.**
  - The stack was taken as the starter default, Astro + Supabase + Cloudflare, because it "ships auth, a Postgres database, and edge deployment out of the box" (`context/foundation/tech-stack.md:26-27`).
  - No document says Supabase must be replaceable.
  - The repo map states the intended boundary: "Services import the Supabase client only as a type" (`context/map/repo-map.md:113`).
  - The project enforces that with the dependency-cruiser rule `services-take-client-as-argument` (`.dependency-cruiser.cjs:16-26`). Its comment: "Domain services in src/lib/services stay pure … A runtime import of the client … breaks plain-Vitest unit tests, mutation runs and the route-handler seam".
  - So the documented intent is _isolation for testability_, not swapping vendors. That intent is the yardstick below.
- **External dependencies** (`package.json`), by layer:
  - `@supabase/supabase-js` and `@supabase/ssr` (data, auth);
  - `zod` (validation);
  - `lucide-react` (icons);
  - `@radix-ui/*` and `class-variance-authority` (UI primitives);
  - `astro:env` (configuration);
  - `clsx` and `tailwind-merge` (class names).
- **Layers in the code:**
  - infrastructure (`src/lib/supabase*.ts`);
  - registries (`src/lib/errors.ts`);
  - services (`src/lib/services/`);
  - middleware (`src/middleware.ts`);
  - API routes (`src/pages/api/**`);
  - pages (`src/pages/*.astro`);
  - components (`src/components/**`);
  - ambient types (`src/env.d.ts`).

## 1. Leaking dependencies found

| package                                                                       | files that know it (non-test)                                                                                                                                       | layers                                                                                                       | leak signals                                                                                                                                                                                                                                                                                                                                                                                        |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase** (`@supabase/supabase-js`, `@supabase/ssr`, and the client's API) | **33** (list in §3.1)                                                                                                                                               | 8: infra, registry, services, middleware, ambient types, API routes, pages, and one component through `User` | query-builder calls in services _and_ routes/pages; library type `User` in `App.Locals` (`src/env.d.ts:3`), read by a UI component (`src/components/Topbar.astro:24`); Postgres/PostgREST error codes interpreted outside infra (`src/lib/errors.ts:249,253`, `src/pages/profile.astro:30-32`); one dependency-free mock of the builder chain kept by hand (`src/test/route-harness.ts`, 263 lines) |
| `zod`                                                                         | 10: `src/lib/services/{doses,nausea,summary-share,weights}.ts`, `src/pages/api/{profile,account/delete,doses/delete,doses/update,weights/delete,weights/update}.ts` | 2 (services, routes)                                                                                         | schemas inline in 6 routes. Its error type is already translated structurally (`IssueLike`, `src/lib/errors.ts:221-244`), so it never reaches pages                                                                                                                                                                                                                                                 |
| `lucide-react`                                                                | 22 (components, layouts, pages)                                                                                                                                     | 1 (UI)                                                                                                       | an icon set used in the UI layer; not a domain leak                                                                                                                                                                                                                                                                                                                                                 |
| `@radix-ui/*`, `class-variance-authority`                                     | 3, all in `src/components/ui/`                                                                                                                                      | 1                                                                                                            | already behind the generic shadcn primitives: the pattern this plan copies                                                                                                                                                                                                                                                                                                                          |
| `astro:env`                                                                   | 3: `src/lib/supabase.ts`, `src/lib/supabase-admin.ts`, `src/lib/config-status.ts`                                                                                   | 1 (infra)                                                                                                    | contained                                                                                                                                                                                                                                                                                                                                                                                           |

How the Supabase count was made: `rg -l '@supabase/|\.from\("|\.rpc\(|\.auth\.|"23505"|PGRST|createClient\(|createAnonClient\(|createAdminClient\(|SupabaseClient' src --glob '!*.test.ts'` returned 33 files. A grep for the **package name** alone finds only 4 non-test files (`src/lib/supabase.ts`, `src/lib/supabase-admin.ts`, `src/middleware.ts`, `src/env.d.ts`). That is the trap here: the package is imported in few places, but its _API_ (`.from().select().eq()`, `.auth.*`, error codes, the `User` type) is used across the code.

## 2. Classification and choice

| package      | (a) layers / files  | (b) replacement cost today                                                                         | (c) documented intent vs code                                                                                                                                                                              |
| ------------ | ------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Supabase** | 8 layers / 33 files | **high**: every route and loader speaks the builder API; tests depend on a hand-written mock of it | **broken**: the intent is "services stay pure" (`.dependency-cruiser.cjs:19-21`), but services _build and return_ Supabase queries (`src/lib/services/doses.ts:20-40`), so the rule holds only for imports |
| zod          | 2 / 10              | low: schemas are small; errors already translated                                                  | not stated                                                                                                                                                                                                 |
| lucide-react | 1 / 22              | low, cosmetic                                                                                      | not stated                                                                                                                                                                                                 |
| radix / cva  | 1 / 3               | already isolated                                                                                   | —                                                                                                                                                                                                          |
| astro:env    | 1 / 3               | already isolated                                                                                   | —                                                                                                                                                                                                          |

**Choice: Supabase.** It is the only dependency that crosses the boundary between domain and infrastructure in both directions, and it does so against a documented intent. The services' purity, which the project says it needs for unit tests, mutation runs and the route seam, is today only _type-level_. Its practical cost is concrete:

- every new query shape must be taught to the builder mock (`src/test/route-harness.ts:85-130`);
- every route repeats the same client plumbing;
- the domain's error meanings ("duplicate dose", "row not found", "nothing changed") are decoded from vendor codes in three places.

## 3. Diagnosis

### 3.1 Every file that knows Supabase today

- **infra:** `src/lib/supabase.ts`, `src/lib/supabase-admin.ts`
- **ambient type:** `src/env.d.ts` (`user: import("@supabase/supabase-js").User | null`, line 3)
- **registry:** `src/lib/errors.ts` (`"23505"`, lines 249, 253; auth error codes, `AUTH_CODES` 203-214)
- **services:** `src/lib/services/{dashboard,doses,nausea,summary-export,summary-share,weights}.ts`. Each declares `type SupabaseClient = NonNullable<ReturnType<typeof createClient>>` (e.g. `doses.ts:7`) and returns builder chains (e.g. `doses.ts:20-28`).
- **middleware:** `src/middleware.ts` (`isAuthSessionMissingError`, line 1; `supabase.auth.getUser()`, line 21)
- **API routes (14):**
  - `src/pages/api/auth/{signin,signup,signout}.ts`
  - `src/pages/api/account/delete.ts`
  - `src/pages/api/{doses,nausea,profile,weights}.ts`
  - `src/pages/api/doses/{update,delete}.ts`
  - `src/pages/api/weights/{update,delete}.ts`
  - `src/pages/api/summary/export.ts`
  - `src/pages/api/summary/shares/revoke.ts`
- **pages (8):**
  - `src/pages/{dashboard,profile,summary,taper,timeline,weight}.astro`
  - `src/pages/summary/share.astro`
  - `src/pages/shared/[token].astro`
- **component (through `App.Locals`):** `src/components/Topbar.astro:24` reads `user.email` from the library's `User`

### 3.2 Duplication

| duplicated knowledge                                                                                         | places                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| "0 rows means not yours or already gone": `.select("id")` after a mutation, then `data.length === 0` → error | `src/pages/api/doses/delete.ts:36`, `doses/update.ts:41`, `weights/delete.ts:36`, `weights/update.ts:41`, `summary/shares/revoke.ts:35` (5×) |
| "23505 means duplicate"                                                                                      | `src/lib/errors.ts:249` (dose), `:253` (weight)                                                                                              |
| the profile column list and read                                                                             | `src/pages/profile.astro:27`, `src/lib/services/dashboard.ts:71`                                                                             |
| `createClient(headers, cookies)` + null → `service_unavailable` + `locals.user` check                        | 16 routes and pages listed in §3.1, e.g. `src/pages/api/profile.ts:33-41`, `src/pages/api/doses.ts:18-26`                                    |
| PostgREST "no row" code                                                                                      | `src/pages/profile.astro:30-32` (`PGRST116`)                                                                                                 |
| the builder chain itself, re-implemented as a mock                                                           | `src/test/route-harness.ts:70-160`                                                                                                           |

### 3.3 Crossings that matter

- **Library type in the UI.** `App.Locals.user` is Supabase's `User` (`src/env.d.ts:3`). Every page and component that reads `Astro.locals.user` depends on the vendor's account shape; `Topbar.astro:24` renders `user.email`.
- **Builder chains returned from "pure" services.** `latestDoseQuery(supabase)` returns an un-awaited PostgREST builder (`src/lib/services/doses.ts:20-28`). The caller awaits it and destructures `{ data, error }` in the vendor's shape (`src/lib/services/dashboard.ts:61-79`).
- **Vendor error codes deciding domain outcomes.** A unique violation becomes "duplicate dose" (`src/lib/errors.ts:249`). "No row" is a PostgREST code compared in a page (`src/pages/profile.astro:32`). Plan 02 needs "0 rows on a versioned update" as a domain conflict, which would be a fourth place.
- **No browser exposure found.** No `.tsx` island imports `@supabase/` (searched `src/components/**`); the client is created server-side with `astro:env/server` (`src/lib/supabase.ts:4`). The server-library-in-the-client-bundle risk is absent today; the port keeps it that way.
- **What is _not_ a leak.** Row field names in snake_case (`dose_date`, `weight_kg`) reach components (`src/components/WeightHistory.astro:38`, `SummarySections.astro:47`). They are the project's own hand-written types (`src/types.ts`), mirroring its own schema. They are not a library structure. Renaming them is optional and out of scope.

## 4. Design

### 4.1 Value objects: the only places that know the vendor's shapes

```ts
// src/lib/domain/account.ts  (new, vendor-free)
export interface Account {
  readonly id: AccountId;
  readonly email: string | null;
}
export type AccountId = string & { readonly __brand: "AccountId" };

// src/lib/domain/store-errors.ts  (new, vendor-free): the outcomes the domain cares about
export type StoreFailure =
  | { kind: "duplicate" } // a uniqueness rule refused the write
  | { kind: "not_found" } // 0 rows: not yours, gone, or a stale version (plan 02)
  | { kind: "unavailable"; code: string; message: string }; // anything else, kept for logs
export class StoreError extends Error {
  constructor(readonly failure: StoreFailure) {
    super(failure.kind);
  }
}
```

```ts
// src/lib/adapters/supabase/translate.ts  (new): the only code that reads vendor codes
export function toAccount(user: User): Account                        // { id: user.id, email: user.email ?? null }
export function toStoreFailure(error: PostgrestError): StoreFailure   // "23505" → duplicate; "PGRST116" → not_found; else unavailable
export function requireRows<T>(data: T[] | null): T[]                 // [] → throw StoreError({ kind: "not_found" })
export const toDose = (row): Dose => …; toWeightEntry, toProfileSettings, toActiveShare, toSharedSummary
```

The mappers are the single place that knows column lists and row shapes. For now they return the existing domain types from `src/types.ts`, so no UI change is forced.

### 4.2 Narrow ports, in the domain's words

Each port is an interface in `src/lib/domain/ports.ts`, named after the glossary (`context/domain/glossary.md`):

```ts
export interface DoseJournal {
  latest(): Promise<Dose | null>;
  history(limit: number): Promise<{ doses: Dose[]; truncated: boolean }>;
  record(owner: AccountId, fields: DoseFields): Promise<void>; // StoreError(duplicate)
  correct(owner: AccountId, id: string, fields: DoseFields): Promise<void>; // StoreError(duplicate | not_found)
  remove(owner: AccountId, id: string): Promise<void>; // StoreError(not_found)
}
export interface WeightLog {
  latest();
  history(limit);
  record();
  correct();
  remove();
} // same shape and errors
export interface NauseaLog {
  isMarked(day: IsoDate);
  mark(owner, day);
  clear(owner, day);
  since(from: IsoDate);
  list(limit);
}
export interface ProfileStore {
  // = plan 02's repository
  load(owner: AccountId): Promise<ProfileSettings>; // StoreError(not_found | unavailable)
  save(owner: AccountId, edit: ProfileEdit): Promise<ProfileSettings>; // StoreError(not_found) on version mismatch
}
export interface MealCatalogue {
  all(): Promise<Meal[]>;
}
export interface ShareLinks {
  create(owner: AccountId, tokenHash: string, lifetimeDays: 1 | 7 | 14): Promise<{ expiresAt: string }>;
  listActive(owner: AccountId, now: string, limit: number): Promise<ActiveShare[]>;
  end(owner: AccountId, id: string): Promise<void>; // StoreError(not_found)
}
export interface SharedSummaryReader {
  read(token: string): Promise<SharedSummary | null>;
} // anonymous, RPC
export interface SummaryExportSource {
  dosesPage(owner, from, to);
  weightsPage(owner, from, to);
  nauseaPage(owner, from, to);
}
export interface Accounts {
  current(): Promise<Account | null>;
  signIn(email: string, password: string): Promise<AuthOutcome>; // AuthOutcome = ok | ErrorCode from AUTH_CODES
  signUp(email: string, password: string): Promise<AuthOutcome>;
  signOut(): Promise<void>;
  deleteAccount(id: AccountId): Promise<void>; // admin client lives only in the adapter
}
```

### 4.3 Adapter and composition

```ts
// src/lib/adapters/supabase/index.ts  (new): implements every port with @supabase/*
export function supabasePorts(headers: Headers, cookies: AstroCookies): Ports | null; // null = not configured
export function anonymousPorts(): Pick<Ports, "sharedSummary"> | null;
// src/lib/supabase.ts and src/lib/supabase-admin.ts move under src/lib/adapters/supabase/
```

**Composition.** The middleware builds `context.locals.ports = supabasePorts(...)` once per request and sets `context.locals.account = await ports.accounts.current()`.

**Routes and pages** read `locals.ports` and `locals.account`. The 16 copies of "create client, null check, user check" become one guard, `requirePorts(context)`.

**Services** take ports, or the plain data the ports return, never a client. For example `loadDashboard(ports, account, today)` replaces `loadDashboard(supabase, userId, today)` (`src/lib/services/dashboard.ts:56`). The pure functions (`doseCycleStatus`, `filterMeals`, `proteinTargetForProfile`, `buildTimeline`, `buildSummaryCsv`) do not change.

**`App.Locals`:** `user: User | null` becomes `account: Account | null` (`src/env.d.ts:3`). `Topbar.astro` reads `account.email`.

## 5. Proof of isolation, and before/after

### 5.1 What a library change touches after the refactor

| change                                                                                       | touches                                                                                            |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Supabase SDK major upgrade, a new `@supabase/ssr` cookie API                                 | `src/lib/adapters/supabase/**` only                                                                |
| PostgREST error code renamed, or a different "no row" signal                                 | `translate.ts` only                                                                                |
| Moving the data to another Postgres client (e.g. a direct SQL driver) or another auth vendor | a new adapter implementing the same ports; composition in `src/middleware.ts` (one line)           |
| Tables, RLS, triggers                                                                        | unchanged: the database stays the guard of R-01, R-03 and R-11; pgTAP, smoke and E2E are untouched |
| API contract (form posts, redirects, error codes)                                            | unchanged                                                                                          |
| UI                                                                                           | unchanged except `Topbar.astro` reading `account` instead of `user`                                |

### 5.2 Before/after for the duplicated places

| before                                                                                            | after                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 5 routes: `.select("id")` + `length === 0` → `*_invalid`                                          | the port method throws `StoreError(not_found)`; each route maps `not_found` to its own code (`dose_invalid`, `weight_invalid`, `share_not_active`)                                                       |
| `errors.ts:249,253` decode `"23505"`                                                              | `translate.ts` decodes it once; `errors.ts` maps `duplicate` → `dose_duplicate` / `weight_duplicate`                                                                                                     |
| `profile.astro:32` compares `PGRST116`                                                            | `ProfileStore.load` throws `not_found`; the page shows the load alert (plan 02)                                                                                                                          |
| profile select in two files                                                                       | one mapper `toProfileSettings`                                                                                                                                                                           |
| `Topbar.astro:24` reads Supabase `User.email`                                                     | reads `Account.email`, a domain value                                                                                                                                                                    |
| `route-harness.ts` mocks the builder chain (`eq`, `gte`, `order`, `limit` …) with filter matchers | route tests use in-memory port fakes (`src/test/fake-ports.ts`). The adapter itself is covered by the existing smoke, isolation smoke and E2E against local Supabase, which already exercise every query |

The UI gets domain data either way. The change is that pages stop seeing `{ data, error }` envelopes and vendor codes and receive values or a `StoreError`.

### 5.3 Open questions about the library's contract, decided in the adapter

1. **Is an RLS-hidden row on update or delete an error?** PostgREST answers an update or delete that matches no visible row with success and an empty array, not an error. Ask for the rows with `.select()`. The project already relies on this (test-plan §6.6, "0 rows is never success"). Decision: `requireRows` in the adapter turns `[]` into `not_found`, so routes no longer need to know.
2. **"No row" on `.single()`.** It returns error code `PGRST116`. `.maybeSingle()` returns `null` data without an error. Decision: `load`-style methods use `.single()` where a row must exist, translating `PGRST116` to `not_found`. Optional reads use `.maybeSingle()` and return `null`.
3. **Duplicates raised by a trigger.** The dose guard raises `errcode = 'unique_violation'` (`supabase/migrations/20261012120000_doses_refuse_duplicate_skip_unchanged_key.sql:27`), which reaches the client as code `23505`, the same as a unique index (`weight_entries`). Decision: both map to `duplicate` in `translate.ts`.
4. **An ended share link updated again.** The trigger raises `55000` (`supabase/migrations/20261031120000_summary_shares_revoke.sql:24`). Decision: map it to `not_found`, matching the current `share_not_active` behaviour, which reaches it only through a race.
5. **Missing session vs auth failure.** `getUser()` without a session returns an `AuthSessionMissingError`, which is not a failure (`src/middleware.ts:1`). Decision: `Accounts.current()` returns `null` for it and throws `unavailable` only for real errors, so the middleware log rule stays in one place.

## 6. Verification and plan

### 6.1 Success criteria (checkable in seconds)

1. `rg -l '@supabase/' src --glob '!*.test.ts'` → only `src/lib/adapters/supabase/**`.
2. `rg -l '\.from\("|\.rpc\(|\.auth\.' src --glob '!*.test.ts'` → only `src/lib/adapters/supabase/**`. **This is the criterion that matters here**: the package-name grep is nearly clean today and hides the API leak.
3. `rg -n '"23505"|PGRST|"55000"' src --glob '!*.test.ts'` → only `src/lib/adapters/supabase/translate.ts`.
4. `npm run deps:check` passes a tightened rule: nothing outside `src/lib/adapters/supabase/` may import `@supabase/*` or the adapter's internals. Only `src/middleware.ts` may import `supabasePorts`.

Criteria 2 and 3 cannot be expressed in dependency-cruiser, which sees imports, not calls. They become a repo-scan test, `src/lib/supabase-boundary.repo.test.ts`, written per cookbook §6.3. It walks the tree and has an allow-list with exact counts that shrinks phase by phase and is empty at the end.

**Files that know the dependency:** 33 today, listed in §3.1. After the refactor, only the files under `src/lib/adapters/supabase/` know it, plus the composition line in `src/middleware.ts`. That is 32 files fewer outside the adapter, and `src/env.d.ts` loses its vendor type.

### 6.2 Phases

The project's change chain is new → research → plan → TDD or implement. Every new test is seen to fail once.

1. **Boundary test first.**
   - Add `supabase-boundary.repo.test.ts` with today's 33 files on the allow-list. It is green on day one.
   - Prove it fails once by adding one `.from(` to a component.
   - Add `src/lib/domain/{account,store-errors,ports}.ts` and `translate.ts` with unit tests: each vendor code maps to its failure, and `[]` maps to `not_found`.
2. **Accounts.**
   - Implement `Accounts` over `supabase.auth` and the admin client.
   - Switch `App.Locals` to `account`.
   - Migrate the middleware, `api/auth/*`, `api/account/delete.ts` and `Topbar.astro`.
   - Gates: the existing route tests (`account-auth.route.test.ts`, `middleware.route.test.ts`) move to fake ports and stay green. `npm run smoke` and the E2E auth specs stay green.
   - Remove 6 files from the allow-list.
3. **Profile.** This phase is plan 02 implemented directly on `ProfileStore`. The aggregate gets its repository as an adapter, not as inline queries. Remove 2 files.
4. **Dose journal, weight log, nausea log, meal catalogue.**
   - The services' query functions move into the adapter.
   - `loadDashboard` takes ports, and the five mutating routes drop their row-count code.
   - Gates:
     - `dashboard.test.ts` and the route tests, now on fakes;
     - `npm run test:mutation` on the touched services: the pure rules must keep their score;
     - `npm run smoke:isolation`: the owner filters now live in the adapter, and this proves they still hold.
   - Remove about 15 files.
5. **Share links, shared summary, export.**
   - Migrate the share create and revoke code, `/shared/[token]` (anonymous ports), `/summary` and `/api/summary/export`.
   - Gates: the isolation smoke's share lifecycle, and `share-link.spec.ts`.
   - Remove the rest.
6. **Close.**
   - The allow-list is empty, and criteria 1–4 hold.
   - Retire `route-harness.ts` builder mocking, keeping its redirect and log assertions.
   - Update test-plan §6.6, the `CLAUDE.md` Architecture "Auth flow" bullets, and the repo map's boundary line.
   - Add the new load-bearing names to `context/domain/glossary.md` only where they are domain words (`Account`, the port names).

**Order note.** Phases 2–5 are independent once phase 1 exists. Phase 3 should go first among them, because plan 02 is the change already chosen and gets its repository for free.

**Risks.**

- The fake ports must not drift from the adapter. The guard is the smoke, isolation and E2E suites, which run the real adapter against local Supabase in CI's `smoke` job.
- The merge gate is advisory (`context/foundation/test-plan.md` §3), so no phase merges with a red check.
