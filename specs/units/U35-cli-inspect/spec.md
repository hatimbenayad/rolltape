# Unit Spec: U35 — CLI `rolltape inspect` Subcommand for Terminal Visual QA

- **Issue:** #77

## Purpose
Expose `renderStudioStill` through a dedicated `rolltape inspect` CLI subcommand so developers and non-MCP shell agents can render any composited frame from a recorded session and inspect both the PNG and motion/layout metadata (`sceneKind`, `sceneLayout`, `cameraScale`, `camera3d`, `spotlightActive`) directly from the terminal.

## Acceptance Criteria
1. `runInspectCommand` in `src/cli/orchestrator.ts` loads `telemetry.json`, resolves `--timestamp <ms>` or `--scene <index>` midpoint, and renders a PNG still via `renderStudioStill`.
2. `rolltape inspect --session <dir> ... --json` emits `{ ok: true, outputPath, width, height, frame, tMs, sceneKind, sceneLayout, cameraScale, camera3d, spotlightActive, cursor }` to stdout with zero ANSI noise.
3. Missing/invalid `--session` or invalid numeric `--timestamp` / `--scene` fails fast with exit code `2` (`EXIT_CODES.INVALID_ARGS`).
4. `test/cli-inspect.test.ts` verifies live PNG rendering, JSON metadata, and exit code `2` validation.
