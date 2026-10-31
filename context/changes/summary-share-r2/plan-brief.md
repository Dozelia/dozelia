# Summary, share card and active links in the new design — Plan Brief

> Full plan: `context/changes/summary-share-r2/plan.md`

## What & Why

Roadmap slice S-49: the `/summary` screen view, the share card, the "Aktywne linki" list and the created-link page (`/summary/share`) move to the round-2 design. It is a presentational change. Behaviour and wording stay as they are, except one new busy label, "Tworzenie linku...".

## Starting Point

`/summary` is one 720 px column inside the S-46 shell. A single share card holds the create form and the link list, and ending a link uses a no-JS `<details>` disclosure. The created-link page shows the "shown once" note as a muted line. `SummarySections` is shared with the doctor's `/shared/[token]` page.

## Desired End State

On a phone, `/summary` shows a header row (title, CSV, print), then the share card, the active links, the disclaimer and the sections. From a content width of 860 px it splits into two columns, with data on the left and sharing on the right. While the link is being created, the share button reads "Tworzenie linku..." and is disabled. The created-link page has a monospace link field and a solid warning notice. A before/after text capture shows no wording change, and print still works.

## Key Decisions Made

| Decision                 | Choice                                                                                                                      | Why (1 sentence)                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| "Tworzenie linku..."     | Built as `SHARE_COPY.creating`, pinned in a test, sent to the script through `data-busy-label`; needs a native-speaker read | Orchestrator approved it, and lessons say to pin wording in constants                                                         |
| Busy state               | Disable only the submit button; restore it on `pageshow`                                                                    | Disabled radios or checkbox would drop their values from the POST                                                             |
| Consent validation       | Keep native `required` and the server redirect alert                                                                        | Behaviour is frozen; the prototype's inline client validation would be a behaviour change                                     |
| Second tap to end a link | Keep `<details>`/`<summary>`, styled as an outline button                                                                   | Works without JS; same behaviour and aria-label                                                                               |
| Column split             | Container query at 860 px content width, share column first in the DOM                                                      | Matches the prototype's `.g2.w75` + `.rev`                                                                                    |
| `SummarySections`        | Restyled here (h2 step, row rhythm); class changes only                                                                     | It is part of the summary screen; the prototype shares it the same way, and the `shared` capture proves the text is unchanged |
| Once-notice              | `Alert variant="warning"`, `role="note"`, one unchanged string                                                              | Matches the colour rule (solid fill, icon) without a new live region or a split string                                        |
| Errors                   | Keep the top query-string alerts                                                                                            | Smallest scope; the prototype's in-card alerts and retry buttons were dropped by the design review                            |

## Scope

**In scope:** `/summary` screen layout, header, share card, active-link card, `SummarySections` classes, `/summary/share` created-link page, `SHARE_COPY.creating`, repo/unit pins, the wording-proof capture.

**Out of scope:** print view and `/shared/[token]` layout (S-51); "Kopiuj link" and select-on-focus (S-50); shell, navigation and tokens; API, schema and other wording changes.

## Architecture / Approach

Astro markup and Tailwind classes using tokens only, `cn()` for variant overrides, lucide icons with `aria-hidden`, and one small inline script for the busy state. The S-46 capture harness is adapted to seven summary states and diffed before and after.

## Phases at a Glance

| Phase                          | What it delivers                                                        | Key risk                                           |
| ------------------------------ | ----------------------------------------------------------------------- | -------------------------------------------------- |
| 1. Baseline capture            | "Before" text of 7 states from unmodified source                        | Capture taken after an edit, so the proof is void  |
| 2. Summary screen              | New `/summary` layout, share card, busy state, link card, section style | Busy state drops form values, or print rules break |
| 3. Created-link page and proof | Restyled `/summary/share`, after-capture, empty diff, all gates         | Wording drift that only the diff catches           |

**Prerequisites:** S-46 merged (done); local Supabase on 127.0.0.1:54321 (shared, do not start or stop it); dev server on port 4351; `.dev.vars` with local keys.
**Estimated effort:** ~1 session across 3 phases.

## Open Risks & Assumptions

- Restyling `SummarySections` also changes the look of the doctor page's sections before S-51 runs. Its text is proved unchanged.
- On desktop the share column comes first in the DOM but sits on the right, so focus order differs from the visual order (this follows the prototype).
- Browser-only checks (layout, busy label, print preview) and the native-speaker read remain for a human.

## Success Criteria (Summary)

- `/summary` and the created-link page match the round-2 layout on a phone and on desktop, in light and dark.
- Creating, ending and printing work exactly as before, and the text diff is empty.
- All gates pass: tests, lint, `astro check`, build and smoke.
