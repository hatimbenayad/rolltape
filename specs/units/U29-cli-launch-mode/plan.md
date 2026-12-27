# Implementation Plan: U29 — CLI Launch Mode Flags

## File Map
- `src/cli/orchestrator.ts` — Forward `style`, `pacing`, and `viewport` through `runPlanCommand` and `runFullPipeline`; include `style`, `pacing`, and `bgmMode` in `FullPipelineResult`.
- `src/cli/index.ts` — Add `parseViewportFlag`, `parseBgmFlag`, `buildRenderConfigFromFlags`, and register all launch flags on root `rolltape [url]`, `rolltape plan`, and `rolltape render`.
- `test/cli-launch.test.ts` — Unit tests for flag parsing, smart launch defaults & overrides, exit code `2` validation, and live `rolltape plan --style launch --json` integration.
