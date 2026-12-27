import { defineConfig } from "tsup";

export default defineConfig([
  {
    entry: {
      index: "src/index.ts",
    },
    format: ["esm"],
    dts: true,
    sourcemap: true,
    clean: true,
    target: "node22",
    splitting: false,
    external: ["kokoro-js"],
    esbuildOptions(options) {
      options.keepNames = false;
    },
  },
  {
    entry: {
      "cli/index": "src/cli/index.ts",
    },
    format: ["esm"],
    dts: false,
    sourcemap: true,
    clean: false,
    target: "node22",
    splitting: false,
    external: ["kokoro-js"],
    esbuildOptions(options) {
      options.keepNames = false;
    },
    banner: {
      js: "#!/usr/bin/env node",
    },
  },
]);
