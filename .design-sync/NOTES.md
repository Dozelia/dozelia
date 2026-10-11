# Design sync notes (Dozelia)

- This repo is an Astro app, not a component package: no `dist/` entry, no Storybook. The converter synthesizes its entry from `src/components/ui/*.tsx` (`srcDir`), so `.d.ts` contracts are weaker than for a built package.
- The converter needs `node_modules/dozelia`; in this repo that is a gitignored symlink: `ln -sfn .. node_modules/dozelia` (recreate after `npm ci`).
- Only the five shadcn React components are synced (alert, button, card, checkbox, input). `LibBadge.astro` is Astro and is not importable.
- `src/styles/global.css` is Tailwind 4 source, so `cssEntry` points at the compiled stylesheet from `npm run build`. The file name carries a hash (`dist/client/_astro/Layout.<hash>.css`): after every rebuild, update `cssEntry` to the new name. `dist/` is gitignored; run `npm run build` before a re-sync.
- Preview scope chosen 2026-10-11: floor cards only (no authored previews). Render check skipped by the user's choice (no Playwright); renders were not machine-checked.
- Account note: `/design-login` authorizes the claude.ai account the browser is signed into. The first login used the wrong account (403 subscription required).

## Re-sync risks

- `cssEntry` hash AND file name change on every build (it was `Layout.<hash>.css`, then `button.<hash>.css`): after each `npm run build`, run `ls dist/client/_astro/*.css` and update `cssEntry`.
- `extraFonts` points at the self-hosted `@fontsource-variable/source-sans-3/index.css`; the compiled CSS references the fonts at `/_astro/...` (dangling in Claude Design), so the converter appends resolving rules after them (later rules win). If `[FONT_DANGLING]` returns, check that this entry still exists after a dependency change.
- Colour tokens are placeholders until S-22 is approved; after S-23 maps the approved values, re-sync so Claude Design sees the real tokens.
- Uploaded 2026-10-11 to Claude Design project "Dozelia" (c096beee-4064-4948-919b-3e89a455d8d4): 13 components as floor cards, render check skipped.
