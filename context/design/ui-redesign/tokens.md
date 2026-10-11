# Final tokens (approved 2026-10-11)

> Generated from `prototype/dozelia-theme.css`, the export from Claude Design. Token names are the repo's existing names (`src/styles/global.css`).
> Read `README.md` in this folder first for the binding notes.

## Colour (oklch)

| Token                      | Light (`:root`)       | Dark (`.dark`)        |
| -------------------------- | --------------------- | --------------------- |
| `--background`             | `oklch(.985 .006 95)` | `oklch(.19 .018 205)` |
| `--foreground`             | `oklch(.22 .025 205)` | `oklch(.95 .008 95)`  |
| `--card`                   | `oklch(1 0 0)`        | `oklch(.23 .02 205)`  |
| `--card-foreground`        | `oklch(.22 .025 205)` | `oklch(.95 .008 95)`  |
| `--popover`                | `oklch(1 0 0)`        | `oklch(.23 .02 205)`  |
| `--popover-foreground`     | `oklch(.22 .025 205)` | `oklch(.95 .008 95)`  |
| `--primary`                | `oklch(.46 .07 195)`  | `oklch(.80 .10 190)`  |
| `--primary-foreground`     | `oklch(.985 .006 95)` | `oklch(.20 .03 205)`  |
| `--secondary`              | `oklch(.94 .02 195)`  | `oklch(.30 .04 200)`  |
| `--secondary-foreground`   | `oklch(.28 .04 200)`  | `oklch(.95 .008 95)`  |
| `--muted`                  | `oklch(.955 .008 95)` | `oklch(.27 .02 205)`  |
| `--muted-foreground`       | `oklch(.46 .025 205)` | `oklch(.75 .02 205)`  |
| `--accent`                 | `oklch(.92 .05 70)`   | `oklch(.34 .05 70)`   |
| `--accent-foreground`      | `oklch(.32 .06 55)`   | `oklch(.92 .04 70)`   |
| `--destructive`            | `oklch(.50 .17 27)`   | `oklch(.70 .17 25)`   |
| `--destructive-foreground` | `oklch(.985 .006 95)` | `oklch(.20 .03 205)`  |
| `--success`                | `oklch(.48 .11 155)`  | `oklch(.74 .13 155)`  |
| `--success-foreground`     | `oklch(.985 .006 95)` | `oklch(.20 .03 205)`  |
| `--warning`                | `oklch(.80 .14 80)`   | `oklch(.82 .14 80)`   |
| `--warning-foreground`     | `oklch(.28 .06 70)`   | `oklch(.24 .05 70)`   |
| `--info`                   | `oklch(.46 .09 235)`  | `oklch(.78 .09 235)`  |
| `--info-foreground`        | `oklch(.985 .006 95)` | `oklch(.20 .03 205)`  |
| `--border`                 | `oklch(.86 .012 150)` | `oklch(.36 .025 205)` |
| `--input`                  | `oklch(.62 .02 200)`  | `oklch(.58 .02 205)`  |
| `--ring`                   | `oklch(.52 .085 195)` | `oklch(.72 .10 190)`  |

`--sidebar-*` are aliased to card, primary and secondary; `--chart-*` are untouched (unused, no charts in scope).

## Radius

| Token                        | Value  | Used for                       |
| ---------------------------- | ------ | ------------------------------ |
| `--radius-sm`                | 6 px   | skeleton blocks                |
| `--radius-md`                | 8 px   | buttons, inputs, tiles, nav    |
| `--radius-lg` (= `--radius`) | 10 px  | meal rows, notices, target box |
| `--radius-xl`                | 14 px  | cards, plan, switch            |
| `--radius-pill`              | 999 px | chips, day segments            |

Depth: flat surfaces and 1 px borders, no shadows.

## Type and spacing

| Item           | Value                                                                                                             |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| Family         | Source Sans 3, 400/500/600/700; `tabular-nums` on figures; fallback `"Noto Sans","Segoe UI",system-ui,sans-serif` |
| Body           | 17 px / 1.55                                                                                                      |
| Small, label   | 15 px / 1.5 (13 px captions only)                                                                                 |
| h2             | 20 px / 1.3, 650                                                                                                  |
| h1             | 24 px / 1.25, 700                                                                                                 |
| Stat           | 32 px / 1.1, 700                                                                                                  |
| Protein target | 48 px / 1, 700                                                                                                    |
| Spacing        | 4 px base: 4, 8, 12, 16 (gaps), 20 (card padding), 24 to 32 (desktop)                                             |
| Touch targets  | at least 44 px nav and secondary, 48 px primary, 52 px tiles, 64 to 68 px rows and switch                         |

## Changed or added against the brief

| Token                                                     | Change                                                                            | Why                                                                                                       |
| --------------------------------------------------------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `--input`                                                 | light `oklch(.62 .02 200)`, dark `oklch(.58 .02 205)`                             | Form-control borders need at least 3:1; `--border` (about 1.3:1) stays for decorative dividers and cards. |
| `--info`, `--info-foreground`                             | light `oklch(.46 .09 235)`; dark `oklch(.78 .09 235)` on ink `oklch(.20 .03 205)` | Not in the brief; a teal-leaning blue used for the disclaimer border and icon.                            |
| `--accent-foreground` (dark)                              | `oklch(.92 .04 70)`                                                               | Needed on dark sand.                                                                                      |
| dark `-foreground` of destructive, success, warning, info | dark ink `oklch(.20 .03 205)`, warning `oklch(.24 .05 70)`                        | Light fills in the dark theme need dark text, not white.                                                  |
| `--radius-sm` to `-xl`, `--radius-pill`                   | new scale; `--radius` = 10 px                                                     | Different rounding per role.                                                                              |
| `--font-sans`                                             | Source Sans 3                                                                     | Humanist, full Polish diacritics, tabular figures.                                                        |

Warning usage: a solid fill with `--warning-foreground` text, never `--warning` as a text colour. Always with an icon and a label.
