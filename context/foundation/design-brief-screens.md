# Design brief 2: the other screens (M-6, S-22 extension)

> Companion to `context/foundation/design-brief.md` (the dashboard brief). Use it in the SAME Claude Design project ("Dozelia") after the dashboard prototype is approved, so every screen shares one design system and the tokens settled there.
> Wording reference: attach the source files named under each screen; they hold the exact Polish copy. Do not reword.
> Drafted 2026-10-11 from the current pages; the screens and states below are what exists today, nothing new.

## Prompt

Continue the Dozelia design in this project. Reuse the design system and the approved dashboard look (tokens, type scale, radius scale, header, alert and card patterns). Do not add new tokens unless a screen needs a colour role that has no token; if so, add it with its on-colour and list it. Same rules as before: mobile first (360 px and desktop), light and dark, touch targets of at least 44 px, visible keyboard focus, reduced motion respected, status colours always with an icon and a text label, text contrast at least 4.5:1. All UI copy is Polish and the existing wording stays exactly as it is. Do not add features, charts, gamification or decorative effects. Do not use purple or navy gradients, glass cards, glows, star backgrounds, mascots, emoji as UI or medical-cross clichés.

Design these screens, in this order, each with all its states (default, hover, focus-visible, disabled, error with the message tied to its field, loading, and empty where it applies):

### 1. Plan zakończenia terapii (tapering plan)

Reference: `src/pages/taper.astro`. Signed-in page with the shared header. Contents, top to bottom:

- Title "Plan zakończenia terapii".
- A prominent, always-visible medical notice (never collapsed): heading "Tylko informacyjnie — to nie jest porada medyczna." and body "To przykładowy harmonogram, który nie został potwierdzony przez lekarza. Każdą zmianę dawki uzgadniaj z lekarzem, który przepisał lek."
- A form: "Lek" select (Wybierz swój lek…, then Ozempic, Mounjaro, Wegovy); after a drug is chosen, a second select "Aktualna dawka <lek> (tygodniowa)" (Wybierz swoją dawkę…, options in mg); a button "Pokaż harmonogram".
- The result: a table with columns "Kiedy" and "Dawka" ("Tygodnie 1–4" with "0,5 mg, raz w tygodniu" style rows, and a final row "Od tygodnia N" with "Zakończ"). Numbers in a tabular style, decimals with a comma.
- A link "Wróć do panelu".
  States: nothing chosen yet (empty), drug chosen without a dose, full schedule, a very long table on a phone (readable without horizontal page scroll), an invalid or missing choice.

### 2. Profil (profile)

Reference: `src/pages/profile.astro`, `src/components/profile/ProfileForm.tsx`, `src/components/profile/DeleteAccountForm.tsx`. Signed-in page with the header. Contents:

- Form: "Waga (kg)" and "Waga docelowa (kg)" number fields (placeholders "np. 75" and "np. 82,5"), "Wykluczenia dietetyczne" as a group of checkboxes (Dieta bezglutenowa, Dieta wegańska, Dieta wegetariańska, Nietolerancja laktozy), the setting that the user's doctor advised a different protein intake (use the existing wording from the source file), and a save button ("Zapisywanie..." while saving).
- "Strefa niebezpieczna": account deletion. The confirmation must be unmistakable and clearly separated from the form, with the destructive style and an explicit confirm step; keep the existing wording from `DeleteAccountForm.tsx`.
  States: saved, field errors tied to the weight fields, saving (disabled and loading), delete confirmation open, delete in progress, delete error.

### 3. Logowanie, Rejestracja and confirm-email (authentication)

Reference: `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/auth/confirm-email.astro`, `src/components/auth/*.tsx`. Not signed in, so a minimal header or none.

- Logowanie: fields "E-mail" (placeholder "ty@example.com") and "Hasło" (placeholder "Twoje hasło") with a show/hide password control, a submit button ("Logowanie..." while loading), and the link to sign up.
- Rejestracja: "E-mail", "Hasło" (placeholder "Min. 6 znaków"), "Powtórz hasło" (placeholder "Wpisz hasło ponownie"), submit ("Tworzenie konta..." while loading), and the link to sign in.
- Confirm-email: "Rejestracja zakończona" / "Sprawdź swoją skrzynkę e-mail" with the existing message that a confirmation link was sent, and the buttons "Przejdź do logowania" / "Wróć do logowania".
  States: field-level errors (password mismatch, too short), a server error banner with the Polish message from the source, loading, disabled, password shown and hidden.

### 4. Home page (not signed in) and the "account deleted" notice

Reference: `src/pages/index.astro`, `src/components/Welcome.astro`, `src/components/Topbar.astro`. A calm landing page for a Polish-language GLP-1 companion: the one-line description (keep the existing wording), three feature cards ("Dziennik dawek", "Jadłospis na dany dzień cyklu", "Plan wyjścia z terapii", each with its existing line), and a clear primary action to sign in or sign up. Header for the logged-out state: "Nie jesteś zalogowany", "Zaloguj się", "Załóż konto". Also show the info notice "Twoje konto zostało usunięte." after deletion.
States: logged-out, after account deletion, and when the app's backend is not configured (the existing config banner).

### Deliver

An interactive prototype of all four screens in all states above, in light and dark at 360 px and desktop widths, plus the final token list (any token you added or changed and why) in oklch so it can be saved in the repo and mapped onto the existing token names.

## Open naming question

The repo names the tapering screen "Plan zakończenia terapii" (page title and dashboard link) and "Plan wyjścia z terapii" (home-page card). The user also called it "Plan zmniejszania dawki". Keep the existing wording unless the user decides on one name; a rename is a copy change for the implementing slice (S-25), not a design decision.
