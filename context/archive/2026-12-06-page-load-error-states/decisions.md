# Decisions — page-load-error-states

## Implementation notes

- The skill normally delegates each phase to a subagent; the edits were made in the main context because each phase
  touched only a few files. Gates, break checks and commits ran as specified.
- Phase 1 lint failed once with 33 "type could not be resolved" errors while ESLint on the changed files was clean;
  it passed on re-run after `npx astro check` had regenerated Astro's types. No code change was involved.

## NEEDS HUMAN CHECK

Each needs a browser user in a worktree whose `.dev.vars` came from `npx supabase status -o env`, with
`npx supabase start` running.

- **1.6** Signed in with weight entries, open `/weight`: history and chart look as before. Temporarily break
  `weightHistoryQuery` in `src/lib/services/weights.ts` (e.g. select `weight_kgx`), rebuild and reload: one red alert
  "Nie udało się wczytać części danych. Odśwież stronę.", no history list, no trend chart; the weight form still saves
  a weight. Revert the break.
- **2.7** Signed in with a saved profile, open `/profile`: form prefilled as before and saving works. Temporarily
  break the select in `src/lib/services/profile-page.ts` (e.g. `weightx`), rebuild and reload: the same alert in
  place of the form, "Strefa niebezpieczna" with the delete-account form still shown. Revert the break.
- **2.8** Run `npm run test:e2e` from that worktree (stop anything on :4321 first): all 11 tests green.
