import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["test/**/*.test.ts"],
    exclude: ["node_modules", "dist", ".rolltape"],
    passWithNoTests: false,
    // Serialize test files so Remotion/Chromium integration suites do not contend
    // for CPU/memory on CI while still isolating each file in its own worker.
    fileParallelism: false,
  },
});
