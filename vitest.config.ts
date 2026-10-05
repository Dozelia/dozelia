import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Plain Vitest config: Astro 7's getViteConfig pulls in the Cloudflare workerd plugin, which breaks the runner.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
