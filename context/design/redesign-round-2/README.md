# Redesign round 2: "evolve sea teal on warm paper" (prototype export)

> Exported from the Claude Design project "Dozelia" (`https://claude.ai/design/p/c096beee-4064-4948-919b-3e89a455d8d4`) by the user on 2026-10-31.
> Brief that produced it: `context/foundation/design-brief-redesign.md`. Builds on the approved M-6 design in `context/design/ui-redesign/` (tokens in `tokens.md` there are the baseline).
> **Status: exported for implementation planning. The user's own browser review of the prototype (phone navigation, dashboard states, dark mode, doctor page, delete flow) was not recorded here; treat the design as proposed until that is confirmed.**
> Claude Design's current version stops on 2026-12-14 (it moves to Artifacts); this folder is the copy that stays in the repo.

## What is here

| Path                                                                                                                    | What it is                                                                                                                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tokens.md`                                                                                                             | Tokens that are new or changed against the repo, the type scale, and the navigation decision. Read this first.                                                                                                              |
| `prototype/Dozelia Round 2.html`                                                                                        | The interactive prototype. Open it in a browser; screen, state, width and theme are in the URL hash (`#c=weight&s=1&t=dark&w=360`).                                                                                         |
| `prototype/r2-*.jsx`, `r2.css`                                                                                          | Round 2 source: shell and navigation (`r2-core`), dashboard (`r2-dash`), weight and timeline (`r2-data`), summary (`r2-summary`), shared page (`r2-shared`), profile, tapering and auth (`r2-screens`), notes (`r2-notes`). |
| `prototype/app.jsx`, `screens1.jsx`, `screens2.jsx`, `dashboard.css`, `dozelia-theme.css`, `styles.css`, `_ds_bundle.*` | Round 1 files and the synced design system that Round 2 loads.                                                                                                                                                              |

Not saved on purpose: the export's `uploads/` folder (copies of repo files attached to the chat, plus a screenshot containing health data), the vendored React copy (the HTML loads React from unpkg), and the per-component synced folders.

Screens in the prototype, each with its states: dashboard, weight, timeline, summary, created link, print view (A4), shared doctor page, profile, tapering plan, sign-in, sign-up, confirm-email, home, and a Notes screen (tokens, navigation, new text).

## Decisions taken in this round

1. **Navigation.** Phone (360 px): header with the brand and a "Menu" button, plus a 64 px bottom bar with four destinations (Panel, Waga, Oś czasu, Podsumowanie), each with an icon and a text label. "Menu" opens a panel listing all six destinations, the signed-in e-mail and "Wyloguj się"; Escape closes it. Desktop (from 860 px): a left side nav with all six destinations, the current page marked by the sidebar accent and a 3 px primary bar. The shared doctor page, sign-in, sign-up and confirm-email show no navigation.
2. **No palette change.** Every existing colour pair already passes AA, so the evolution is structure and a few tokens (see `tokens.md`).
3. **"Kopiuj link" is kept** (user decision, 2026-10-31). It is a new feature on `/summary/share`: three new strings and clipboard code. The read-only field that selects the whole link on focus stays as the fallback. Plan it as its own item in the implementation milestone.
4. **Removed after review:** the brand line above the doctor page heading, the "Błąd" label on the share-card error, the "Spróbuj ponownie" retry buttons, the "Wybierz lek." validation on the tapering form, and a weight-lookup failure message (a failed lookup shows the empty state, as in the app).

## Wording

42 of 47 rows in the prototype's copy table are existing app text. The prototype is illustrative: **implement with the app's real constants, never copy text from the prototype.** Items to treat with care:

| Text in the prototype                                               | What to do when implementing                                                                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "Menu", "Główna nawigacja"                                          | New. Needs a native-speaker read.                                                                                                                            |
| "Kopiuj link", "Skopiowano", "Link skopiowany do schowka."          | New (kept by decision). Needs a native-speaker read.                                                                                                         |
| "Tworzenie linku..." (share button while creating)                  | New. Needs a native-speaker read.                                                                                                                            |
| "Nie jesteś zalogowany" (signed-out header)                         | Marked new in the table, but it is existing text in `src/components/Topbar.astro` line 38. Use it as is.                                                     |
| "Aplikacja nie jest skonfigurowana / Brak połączenia z serwerem. …" | Not in the app. The real notice is `src/lib/config-status.ts`: "Supabase nie jest skonfigurowany — funkcje uwierzytelniania są wyłączone." Use the real one. |
| Weight field as a text input                                        | The app uses a number field. Keep the app's behaviour unless a separate change decides otherwise.                                                            |
| Confirm-email emoji replaced by an icon                             | A deliberate design change (the brief rules out emoji as UI).                                                                                                |

Medical notices and disclaimers must keep their exact existing wording and stay visible in every state (the repo's tests pin them).

## Checks that still need a human

- [ ] Browser review of the prototype at 360 px and desktop, light and dark, including the phone navigation, the three cycle states (Due today, Missed window, Long gap), the doctor page, the print view and the delete-account flow.
- [ ] Native-speaker read of the five new strings above.
- [ ] Decision on whether the repo's Tailwind scan fix (`@source not "../../context";` in `src/styles/global.css`) goes in before the next `/design-sync`; Claude Design reports 26 harmless `--tw-*` warnings caused by archived HTML under `context/` and one unused `ring-purple-400` class.

## Next step

Run `/next-milestone` with the description "Apply the approved redesign" and point it at this folder. Suggested slice order: tokens and shared navigation first, then the dashboard, then weight, timeline and summary (including "Kopiuj link"), then the shared page and print view, then profile, tapering plan and the auth screens.
