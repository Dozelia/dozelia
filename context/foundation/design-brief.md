# Design brief: Dozelia UI redesign (M-6, S-22)

> Source: the user's Claude Design prompt, saved verbatim on 2026-10-11 so the visual direction lives in the repo.
> Used by S-22 (prototype in Claude Design) and as the reference when S-23 to S-26 map the approved design onto the existing token names.
> Wording baseline for the dashboard (Polish copy that must not change): `context/archive/2026-10-11-dashboard-token-contract/baseline/*.txt`.

## Prompt

Design a new UI for "Dozelia", a Polish-language web app that accompanies people on GLP-1 therapy (Ozempic, Mounjaro, Wegovy): a dose journal plus meal plans that help reach enough protein despite low appetite. It is a HEALTH app: calm, trustworthy, clear. Use the design system imported from the repo (shadcn/ui components and tokens in src/styles/global.css). Do not create a parallel system: every colour is a token; a new colour is a new token with a matching on-colour.

### Audience and context

- Adults in Poland managing their own treatment at home, mostly on a phone, often feeling unwell (nausea, low appetite). Minimise effort and cognitive load: few choices per screen, big touch targets, one primary action.
- All UI copy is Polish. Keep the existing Polish wording exactly; do not reword or translate it.

### Visual direction: "sea teal on warm paper"

- Mood: calm, clinical-but-warm, quiet confidence. Think a trusted health tool, not a fitness or gaming app.
- Starting palette (oklch; adjust only if contrast stays AA and tell me what you changed):
  - Light: background oklch(0.985 0.006 95), foreground oklch(0.22 0.025 205), card oklch(1 0 0), primary oklch(0.46 0.07 195) with on-primary oklch(0.985 0.006 95), secondary oklch(0.94 0.02 195) with on-secondary oklch(0.28 0.04 200), muted oklch(0.955 0.008 95) with muted text oklch(0.46 0.025 205), accent (warm sand, use sparingly) oklch(0.92 0.05 70) with on-accent oklch(0.32 0.06 55), border oklch(0.86 0.012 150), focus ring oklch(0.52 0.085 195), destructive oklch(0.50 0.17 27), warning oklch(0.80 0.14 80) with on-warning oklch(0.28 0.06 70), success oklch(0.48 0.11 155).
  - Dark: background oklch(0.19 0.018 205), foreground oklch(0.95 0.008 95), card oklch(0.23 0.02 205), primary oklch(0.80 0.10 190) with on-primary oklch(0.20 0.03 205), secondary oklch(0.30 0.04 200), muted oklch(0.27 0.02 205) with muted text oklch(0.75 0.02 205), accent oklch(0.34 0.05 70), border oklch(0.36 0.025 205), ring oklch(0.72 0.10 190), destructive oklch(0.70 0.17 25), warning oklch(0.82 0.14 80), success oklch(0.74 0.13 155).
- Typography: a highly legible humanist sans; clear scale with generous line height; numbers (grams, kilograms, days) in a tabular style.
- Shape and depth: restrained. One consistent radius scale, not identical rounding everywhere; flat surfaces with thin borders and at most one subtle shadow level.
- DO NOT use: purple or navy gradients, blurred "glass" cards, glow effects, star or space backgrounds, confetti, mascots, streaks or XP, emoji as UI, or stock "medical cross" clichés. Do not imitate any existing GLP-1 app (Shotsy, GLPeak, Glowise, Glone and similar); find our own look.
- Status colours (error, warning, success) must ALWAYS be paired with an icon and a text label, never colour alone. Text contrast at least 4.5:1, UI components and focus rings at least 3:1, in both themes.

### Design the dashboard first, plus the shared header

The dashboard is the most-used screen, shown after sign-in. It contains, top to bottom:

1. Dose log: choose medication (Ozempic / Mounjaro / Wegovy) and the dose date, then save. Saving shows today's meal plan immediately, without another action.
2. Cycle status: current cycle day, next dose due, and an overdue/missed state.
3. Today's meal plan for the cycle day: the daily protein target in grams, shown together with the rule behind it and its source, and a list of high-protein, small-volume meals suited to low appetite.
4. A prominent "Dziś mam nudności" (nausea today) toggle that switches the list to light, easily digestible meals. The nausea-on state may feel visibly gentler and calmer, but must stay the same layout.
5. Safety notices, visible in EVERY state, never collapsed or decorative: the plan is informational and does not replace a dietitian or doctor; and when the protein target is withheld (body weight below 50 kg, or the user set "my doctor advised a different protein intake") the target and meal list are replaced by a clear message pointing to their doctor or dietitian.

Header: brand name, navigation (dashboard, profile, tapering plan), signed-in user, sign out.

### States

Design every one: default, hover, focus-visible, disabled (truly inactive, not just faded), error (message tied to its field), empty (no doses yet; no meals available), loading (skeleton that keeps the final layout, no layout shift).

Also show: nausea on, protein target withheld, overdue dose, very long meal names, a 360 px phone width, a desktop width, and light and dark themes.

### Constraints

- Mobile first. Touch targets of at least 44 px. Visible keyboard focus everywhere. Respect reduced motion; no decorative animation.
- Do not add features beyond those listed (no charts, no drug-level graphs, no social or gamification, no new data).
- The medical notices and disclaimers must stay prominent and their wording unchanged.

### Deliver

An interactive prototype of the dashboard and header in all states above, plus a list of the final token values (colours for both themes, radius scale, type scale, spacing) in oklch, so they can be saved in the repo and mapped onto the existing token names. List any token you added or changed and why.

## Mapping note (for S-23)

The prompt's "on-<colour>" names map to the existing `--<colour>-foreground` tokens in `src/styles/global.css`; "focus ring" maps to `--ring`. Do not add new token names per screen: map the approved values onto the existing ones and add a token only when the design needs a role that has none.
