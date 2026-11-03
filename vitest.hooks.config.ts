import { defineConfig } from "vitest/config";

// Proof for the agent hooks in .claude/hooks/. Kept out of the default `npm test` (~1 s) because it
// spawns git and npx in throwaway repos; run with `npm run test:hooks`. The Stop hook runs it when
// .claude/ changes, and CI runs it on every push.
export default defineConfig({
  test: {
    include: ["scripts/agent-hooks.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
