# Implementation Plan: U08 — Zero-Config CLI & Orchestrator

## File Map
- `src/cli/exit-codes.ts` — `EXIT_CODES` (`0/1/2/3`), `CliArgError`, and `classifyErrorExitCode`.
- `src/cli/doctor.ts` — `runDoctor()` probing Node >= 22, Playwright Chromium, FFmpeg/ffprobe, and optional local TTS CLIs.
- `src/cli/orchestrator.ts` — Reusable stage orchestrators (`runPlanCommand`, `runRecordCommand`, `runRenderCommand`, `runFullPipeline`).
- `src/cli/index.ts` — Commander CLI with Clack interactive UI, `--json` pure stdout mode, and subcommands (`<url>`, `plan`, `record`, `render`, `doctor`, `mcp`).
- `test/cli.test.ts` — Unit tests for exit-code classification, doctor, argument validation, and real `dist/cli/index.js` subprocess tests (including `plan --json` on a live localhost fixture).
