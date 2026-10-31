# Design brief: Dozelia redesign round 2 (draft)

> Draft written 2026-10-31 for the user to edit, then paste into Claude Design and save here verbatim, as was done for `design-brief.md` and `design-brief-screens.md`.
> Assumption to confirm before use: **scope is the whole app, and the direction is "evolve"** (keep the sea-teal look as the starting point, rethink structure and the screens added since M-6). If you want a new visual direction instead, rewrite "Visual direction" below. If you want only the new screens, delete sections 1 to 3 of "Screens".
> Reference design already approved: `context/design/ui-redesign/` (`tokens.md`, `README.md`, `prototype/`). Current tokens: `src/styles/global.css`.
> Wording reference: attach the source files named under each screen; they hold the exact Polish copy.

## Prompt

Redesign "Dozelia", a Polish-language web app that accompanies people on GLP-1 therapy (Ozempic, Mounjaro, Wegovy). It started as a dose journal with a protein-aware meal plan and has grown into a small record of the user's therapy: doses, weight, nausea days, a printable summary for a doctor and a time-limited share link. It is a HEALTH app: calm, trustworthy, clear. Use the design system imported into this project (shadcn/ui components and the tokens in `src/styles/global.css`). Do not create a parallel system: every colour is a token, and a new colour is a new token with a matching on-colour.

### What is wrong today (design these away)

- There is no shared navigation. Pages are reached through links on the dashboard, so users have no map of the app: dashboard, weight, timeline, summary, profile, tapering plan.
- The dashboard has grown long: dose form, cycle status, meal plan, protein target, nausea toggle, dose history with per-dose edit, delete and nausea counts. The most-used action and the most important status are no longer obvious.
- The data screens (weight, timeline, summary) use similar lists and cards but were built one at a time, so spacing, headings, empty states and the chart do not feel like one family.
- The page a doctor opens from a share link, and the printable summary, need to feel clinical and quiet, and must work on paper.

### Audience and context

- Adults in Poland managing their own treatment at home, mostly on a phone, often feeling unwell (nausea, low appetite). Minimise effort and cognitive load: few choices per screen, big touch targets, one primary action per screen.
- A second audience: a doctor opening a shared link or reading a printout. They want facts, dates and numbers, quickly.
- All UI copy is Polish. Keep the existing Polish wording exactly; do not reword or translate it. Where a screen needs a label that does not exist, mark it clearly as "new wording, needs approval" instead of inventing final text.

### Visual direction: evolve "sea teal on warm paper"

- Keep the mood: calm, clinical-but-warm, quiet confidence. A trusted health tool, not a fitness or gaming app.
- Start from the current tokens (see `tokens.md` in the attached design). You may propose changes to palette, type scale, radius scale or spacing; for each one say what changed and why, and keep contrast at AA.
- Typography: the humanist sans already in use (Source Sans 3), self-hosted in production. Numbers (grams, kilograms, days) in a tabular style.
- Shape and depth: restrained. One consistent radius scale, flat surfaces with thin borders and at most one subtle shadow level.
- DO NOT use: purple or navy gradients, blurred "glass" cards, glow effects, star or space backgrounds, confetti, mascots, streaks or XP, emoji as UI, or stock "medical cross" clichés. Do not imitate any existing GLP-1 app.
- Status colours (error, warning, success) must ALWAYS be paired with an icon and a text label, never colour alone. `warning` is only a solid fill with its on-colour text, never a text colour or a tint. Text contrast at least 4.5:1, UI components and focus rings at least 3:1, in both themes.
- Charts get their own tokens (line and grid colours, both themes). The chart must have a text alternative that states the same numbers.

### Screens

Design these, in this order. Each with its states: default, hover, focus-visible, disabled (truly inactive, not just faded), error with the message tied to its field, loading (skeleton that keeps the final layout), empty where it applies.

1. **Shared header and navigation** (new). One header on every signed-in screen: brand name, navigation to dashboard, weight, timeline, summary, profile and tapering plan, signed-in user, sign out. Phone: a pattern that keeps all six destinations reachable in one tap or two. Use only the existing page titles as labels. The public share page and the sign-in screens must not show it.
2. **Dashboard** (`src/pages/dashboard.astro`, `src/components/DoseLogForm.astro`, `src/components/DoseHistory.astro`). Same content as today, new hierarchy: the dose log and the cycle status first, then today's meal plan with the protein target, rule and source, then the nausea toggle, then the dose history. Safety notices stay visible in every state, never collapsed.
3. **Weight** (`src/pages/weight.astro`, `WeightLogForm.astro`, `WeightHistory.astro`, `WeightTrendChart.astro`). Log form, trend chart (first value, last value and number of entries only, no direction word, no advice), history with the change since the previous entry. States: no entries, one entry, many entries, a failed lookup.
4. **Timeline** (`src/pages/timeline.astro`, `TimelineList.astro`). Doses, weight entries and nausea days in one date-ordered list grouped by day, with the weight chart above it. States: nothing logged, a cut-off list with its note, a failed lookup.
5. **Summary for a doctor** (`src/pages/summary.astro`, `SummarySections.astro`) including the share card and the list of active links (`src/pages/summary/share.astro`). Screen view and print view as two separate designs. Share card: lifetime choice (1, 7 or 14 days), the required consent checkbox, the create button. Created-link page: the link shown once with its expiry. Active links: creation time, expiry, lifetime, and an end-link action behind a second confirming tap.
6. **Shared page for a doctor** (`src/pages/shared/[token].astro`). Read-only, no navigation, no account, no name or email anywhere. Heading, link expiry, generation date, the "does not replace a doctor" notice, the three sections. States: valid link, not found or expired (one neutral page for both), too many requests, service unavailable.
7. **Profile, tapering plan, sign-in, sign-up, confirm-email, home** (`profile.astro`, `taper.astro`, `src/pages/auth/*`, `index.astro`). Bring them in line with the new header and patterns; their content does not change.

### Constraints

- Mobile first, 360 px phone width and a desktop width, light and dark themes. Touch targets of at least 44 px. Visible keyboard focus everywhere. Respect reduced motion; no decorative animation.
- Do not add features or data. No new charts beyond the existing weight trend, no drug-level graphs, no social or gamification.
- Medical notices and disclaimers stay prominent and keep their exact wording. Wording about trends states numbers only, with no interpretation (see Open Roadmap Question 14).
- No text may imply advice, a diagnosis or a cause (for example for nausea after a dose).

### Deliver

An interactive prototype of the screens above, in all states, in both themes and both widths, plus:

- the final token values (colours for both themes, radius scale, type scale, spacing, chart tokens) in oklch, with every token added or changed marked and explained;
- a one-paragraph description of the navigation pattern for phone and for desktop;
- a list of every piece of text that is new or changed, so each can be approved before it ships.

## Mapping note (for the implementing slices)

The prompt's "on-<colour>" names map to the existing `--<colour>-foreground` tokens in `src/styles/global.css`; "focus ring" maps to `--ring`. Do not add new token names per screen: map approved values onto the existing names and add a token only when the design needs a role that has none. `src/lib/color-scan.repo.test.ts` and the copy scan fail the build on hard-coded colours and new English strings.
