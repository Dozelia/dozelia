# Shared doctor page and print view in the new design — Plan Brief

> Full plan: `context/changes/doctor-page-print/plan.md`
> Decisions log: `context/changes/doctor-page-print/decisions.md`

## What & Why

Roadmap slice S-51: the user can give a doctor a quiet, read-only shared page and print the summary on paper in the round-2 design. The doctor page gets the new layout, and printing produces a calm sheet that is dark on white whatever theme the device uses (today a dark-mode print comes out light-on-white).

## Starting Point

`/shared/[token]` already enforces the privacy rules (noindex, no-store, no-referrer, rate limit first, no account data, one neutral 404 page) and renders S-49's `SummarySections`. Printing uses `window.print()` with `print:hidden` on chrome but the current theme's tokens.

## Desired End State

The shared page shows a 760 px column: heading, a bordered meta box (link expiry, generated date, "Drukuj" with icon), the disclaimer and the section cards; its error pages show the unchanged text in info / warning / destructive notices. Printing `/summary` or a shared link gives a dark-on-white sheet with ruled section headings, mid-grey dividers, a bordered disclaimer and 16 mm margins.

## Key Decisions Made

| Decision      | Choice                                                                    | Why (1 sentence)                                                                 | Source       |
| ------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------ |
| Print view    | Print stylesheet (`.paper` scope in `@media print`), no on-screen preview | A preview screen would be new behaviour and need an unapproved new string        | Plan         |
| Paper tokens  | Re-declare existing names in `global.css` with tokens.md values           | tokens.md: "No new names"; keeps views on token utilities                        | Design       |
| Brand line    | None on screen or paper                                                   | The app has none; README decision 4 removed it; adding one breaks frozen wording | Orchestrator |
| Meta rows     | One block per row, label keeps its colon                                  | Keeps every captured text line identical                                         | Plan         |
| Error notices | not-found `info` (no alert role), 429 `warning`, 503 `destructive`        | Follows the prototype and the warning colour rule                                | Plan         |
| Page breaks   | Headings `break-after: avoid`, rows `break-inside: avoid`                 | A whole-section rule is ignored for long dose lists                              | Plan         |
| Wording proof | S-49 harness on port 4381, 6 states, 429 captured last                    | Same proof pattern as S-46/S-49; limiter window would poison later states        | Plan         |
| 503 state     | Pinned by repo test, not captured live                                    | Would need stopping the shared local Supabase                                    | Plan         |

## Scope

**In scope:** `/shared/[token]` screen view (ok, not-found/expired, 429, 503); print view of `/summary` and `/shared/[token]`; `.paper` tokens and `@page` in `global.css`; print classes in `SummarySections`; repo tests; before/after capture.

**Out of scope:** on-screen A4 preview and `--elevation` use (FOLLOW-UP); `shared_summary` function, migrations, rate limiter, share/revoke routes; created-link page (S-50); shell and navigation; any wording change.

## Architecture / Approach

A `paper` class on each page wrapper is inert on screen; under `@media print` it re-declares the colour tokens, and because `@theme inline` utilities read the variables directly, everything inside prints dark on white. `print:` utilities flatten the section cards and square the disclaimer. The shared page restyle is markup and classes only; its frontmatter logic is untouched and pinned by repo tests.

## Phases at a Glance

| Phase                          | What it delivers                                     | Key risk                                                 |
| ------------------------------ | ---------------------------------------------------- | -------------------------------------------------------- |
| 1. Baseline capture            | "Before" text, statuses and headers for 6 states     | 429 state captured too early poisons later shared states |
| 2. Print view (`.paper` scope) | Dark-on-white sheet from both pages                  | A missed token leaks dark-mode colour into print         |
| 3. Shared doctor page + proof  | New screen layout, notices, after capture, all gates | Meta-row markup splitting captured text lines            |

**Prerequisites:** S-49 merged (done); local Supabase running at 127.0.0.1:54321; `.dev.vars` with local keys; port 4381 free.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- Print fidelity, dark-mode print and screen-reader behaviour are browser-only checks (NEEDS HUMAN CHECK).
- Assumes the local workerd limiter simulation answers 429 after 30 requests per minute, as configured.
- S-50 edits the created-link page in parallel; this slice does not touch it, so no merge conflict is expected.

## Success Criteria (Summary)

- A doctor opening the link sees the new layout with no name, e-mail, navigation or brand, and the same privacy headers and statuses as before.
- Printing the summary from either page gives a readable dark-on-white sheet in both themes.
- Every captured text line is unchanged.
