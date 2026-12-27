import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    exclude: ["node_modules", "dist", ".rolltape"],
    passWithNoTests: false,
    // Run in a single fork so Remotion's webpack bundle cache is reused across studio/E2E
    // suites and headless Chromium instances never contend for CPU/memory on CI runners.
    pool: "forks",
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
});
