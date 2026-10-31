# Redesign round 2: tokens, type and navigation

> Source: the prototype's Notes screen (`prototype/r2-notes.jsx`), exported 2026-10-31. Values are oklch. Baseline: `context/design/ui-redesign/tokens.md` and `src/styles/global.css`.
> Map approved values onto the existing token names. Add a token only where the design needs a role that has none.
> Contrast is computed live in the prototype from the loaded tokens (Notes screen, tab "Tokens"); open `prototype/Dozelia Round 2.html#c=notes&s=0` to see every pair in both themes. The prototype reports all pairs passing AA.

## New or changed against the repo

| Token / item           | Light                                      | Dark                       | Status  | What and why                                                                                                                                                       |
| ---------------------- | ------------------------------------------ | -------------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `--chart-line`         | oklch(.46 .07 195)                         | oklch(.80 .10 190)         | changed | Weight line and markers. Repo today: light oklch(.46 .09 215), dark oklch(.78 .10 200) (added in S-41). Prototype moves it to the primary hue with its own name.   |
| `--chart-grid`         | oklch(.88 .012 150)                        | oklch(.36 .025 205)        | changed | Horizontal gridlines, decorative: every value is also in text. Repo today: light oklch(.90 .012 200), dark oklch(.34 .02 205).                                     |
| `--chart-axis`         | oklch(.46 .025 205)                        | oklch(.75 .02 205)         | new     | Axis labels at 13 px, 4.5:1 on the card.                                                                                                                           |
| `--elevation`          | 0 1px 3px oklch(.22 .025 205/.12)          | 0 1px 3px oklch(0 0 0/.45) | new     | The one shadow level. Used only by the phone menu panel and the print sheet on screen.                                                                             |
| `--text-caption`       | .8125rem                                   | .8125rem                   | new     | Tab-bar labels, chart axis, year under a date. Nothing smaller.                                                                                                    |
| h1 size                | 1.5rem                                     | 1.75rem at 860 px and up   | changed | Desktop gets one step up now the side nav gives the title room.                                                                                                    |
| `.paper` scope (print) | ink oklch(.18 .01 205) on oklch(1 0 0)     | same (ignores theme)       | new     | Re-declares existing names inside the print sheet so paper is always dark on white, with mid-grey rules (oklch .55) that survive greyscale printers. No new names. |
| `--sidebar*`           | existing                                   | existing                   | kept    | Already in the token set; now used by the desktop side nav.                                                                                                        |
| All other colours      | see `prototype/dozelia-theme.css`          | same                       | kept    | No palette change.                                                                                                                                                 |
| Radius                 | sm .375 · md .5 · lg .625 · xl .875 · pill | same                       | kept    | Usage fixed: sm skeletons, md controls and buttons, lg notices, rows and stat tiles, xl cards, pill chips and switch tracks.                                       |
| Spacing                | 4 px base: 4 · 8 · 12 · 16 · 24 · 32       | same                       | kept    | Page padding 16 (phone) and 32 (desktop), card padding 20, card gap 16 / 24, controls 48 px tall, nav items 44 to 58 px.                                           |

Implementation note: `--chart-line` and `--chart-grid` already exist in `src/styles/global.css` with the values quoted above; `--chart-axis`, `--elevation` and `--text-caption` do not exist yet. The colour scan (`src/lib/color-scan.repo.test.ts`) stays authoritative: new tokens need both themes and a matching foreground where relevant.

## Type scale

| Role                                                   | Size / weight                     | Status  |
| ------------------------------------------------------ | --------------------------------- | ------- |
| Page title (h1)                                        | 1.5rem / 700; 1.75rem from 860 px | changed |
| Section title (h2)                                     | 1.25rem / 650                     | kept    |
| Day or group heading (h3)                              | 1rem to 1.125rem / 650 to 700     | kept    |
| Body                                                   | 1.0625rem / 400, line-height 1.55 | kept    |
| Secondary, notes                                       | .9375rem                          | kept    |
| Caption                                                | .8125rem / 600                    | new     |
| Key figures (protein 3rem, cycle 2rem, values 1.25rem) | 700, tabular and lining numerals  | kept    |

## Navigation

Six destinations: Panel, Dziennik wagi, Oś czasu, Podsumowanie dla lekarza, Profil, Plan zakończenia terapii (labels are the existing page titles; "Menu" and "Główna nawigacja" are new).

- **Phone (360 px):** header with the brand and a "Menu" button; a bar fixed to the bottom, 64 px tall, with Panel, Waga, Oś czasu and Podsumowanie (icon plus text label, labels may wrap to two lines, current item marked by a bar and bold colour, not colour alone). "Menu" opens a panel with all six destinations, the signed-in e-mail and "Wyloguj się"; Escape closes it. Profil and Plan zakończenia terapii are two taps away.
- **Desktop (from 860 px):** no header or bottom bar; a left side nav with all six destinations and icons, the current page marked with the sidebar accent and a 3 px primary bar, the e-mail and "Wyloguj się" pinned at its foot.
- **No navigation:** the public shared page, sign-in, sign-up and confirm-email. Sign-in screens and home show only the brand (home adds "Zaloguj się" and "Załóż konto").
- **Why:** six items is too many for a tab bar at 360 px, and a hamburger alone hides the map. The split keeps the daily loop (log dose, log weight, timeline, summary) one tap away.
