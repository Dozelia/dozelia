# Entry Screens Redesign — Plan Brief

> Full plan: `context/changes/redesign-entry-screens/plan.md`
> Decisions: `context/changes/redesign-entry-screens/decisions.md`

## What & Why

Roadmap slice S-24 (MS-02, MS-04): users can sign in, sign up, confirm their email and see the home page in the approved "sea teal on warm paper" design, in all seven interactive states. It finishes the entry half of the redesign that S-23 started on the dashboard, while S-25 does profile and taper in parallel.

## Starting Point

The four screens still draw a dark "cosmic" glass look with literal palette classes; field errors are not tied to their inputs, the password toggle is 16 px, and the forms have no visible loading state (`useFormStatus` never fires for a native POST). S-23 already mapped the tokens, self-hosted the font, added `Layout`'s `colorScheme="system"` prop, restyled `Alert` and added the `touch` button size.

## Desired End State

All four screens use only token classes, follow the OS light/dark preference and match the prototype at 360 px and desktop. Field errors are announced with their field, a valid submit shows the pending text on a disabled button, notices carry an icon, and every control is at least 44 px. Every word, placeholder and `aria-label` is exactly as before, proven by diffs.

## Key Decisions Made

| Decision                                                               | Choice                                                                                    | Why (1 sentence)                                                                   | Source      |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ----------- |
| Shared `FormField` / `SubmitButton` (also used by S-25's profile form) | Restyle in place, only optional props added                                               | S-25 cannot edit `auth/*`, so a breaking change would fail after the merge.        | Plan        |
| Theme                                                                  | Entry pages pass the existing `colorScheme="system"`; Layout default unchanged            | Does not change S-25's pages behind its back.                                      | Plan / S-23 |
| Header                                                                 | No brand header; `Topbar` restyled in place with its own words                            | Task forbids a site header and new labels.                                         | Task        |
| Loading state                                                          | Form-owned `submitting` state → `SubmitButton pending`; inputs `readOnly`, not `disabled` | `useFormStatus` ignores native POST; `disabled` inputs would drop out of the POST. | Plan        |
| Wording proof                                                          | 15-state text + attribute capture (dev + preview) and a source literal snapshot           | Client-only copy is invisible to a server capture.                                 | Plan / S-23 |
| CTA emphasis                                                           | Keep DOM order; "Załóż konto" filled, "Zaloguj się" outline                               | Design emphasis without moving text nodes.                                         | Plan        |
| Confirm-email emoji                                                    | Keep, `aria-hidden`                                                                       | It is a text node in the baseline.                                                 | Plan        |
| Field leading icons                                                    | Keep, muted                                                                               | `icon` is a required prop used by S-25.                                            | Plan        |

## Scope

**In scope:** `index.astro`, `auth/*.astro`, `components/auth/*`, `Welcome.astro`, `Topbar.astro`, `Banner.astro`; `Layout.astro` and existing `ui/*` only if additively needed (none expected); a capture harness and a literal snapshot in the change folder; one unit test for field wiring.

**Out of scope:** wording changes or prototype words; site header/brand/nav; `global.css` and new tokens; widening the colour gate (S-26); deleting `bg-cosmic` (S-26); profile/taper/dashboard files; API, middleware, `src/lib`.

## Architecture / Approach

Capture first (server text + attributes for 15 states, literal snapshot of owned source) on the untouched tree. Restyle the auth components and pages on tokens with `Card`, `Input`, `Button touch` and `Alert destructive`, add `aria-invalid`/`aria-describedby` and the pending state. Restyle `Banner` (icon notices), `Topbar` and `Welcome` in place, keeping DOM order. Capture again and diff.

## Phases at a Glance

| Phase                                        | What it delivers                                                                             | Key risk                                                       |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| 1. Baseline harness and "before" capture     | 15-state text/attribute baseline and literal snapshot, no `src` edit                         | Preview capture needs a build with the dev server stopped      |
| 2. Auth screens and shared auth components   | Sign-in, sign-up, confirm-email in the design with errors tied to fields and a loading state | Breaking `ProfileForm` (S-25) or dropping values from the POST |
| 3. Home page, Topbar, Banner and final proof | Home and notices in the design; all diffs and checks green                                   | A moved text node breaking the sequential diff                 |

**Prerequisites:** S-23 merged (it is); local Supabase running at 127.0.0.1:54321; dev/preview on port 4351 only.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- The literal snapshot uses a heuristic; false positives only make it stricter, and any intended difference must be explained in `decisions.md`.
- The missing-config `Banner` state cannot be captured with Supabase configured; it stays a manual check.
- Visual match to the prototype, hover, focus and theme are browser-only checks and go to `NEEDS HUMAN CHECK`.

## Success Criteria (Summary)

- Users see all four entry screens in the new design, light and dark, at 360 px and desktop, with every state working.
- Every word on these screens is unchanged (empty diffs over 15 states and the source literals).
- The dashboard colour gate still passes unwidened, only owned files changed, and the profile form still builds.
