# Unit Spec: U08 — Zero-Config CLI, Presets & End-to-End Orchestrator

- **Issue:** `#9`
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Dependencies:** `#4` (`U03`), `#5` (`U04`), `#7` (`U06`), `#8` (`U07`)

## 1. Objective
Wire the complete `rolltape` pipeline (`discover -> plan -> record -> audio -> render`) into a zero-config developer CLI (`npx rolltape http://localhost:3000`) with Commander + Clack UX, subcommands (`plan`, `record`, `render`, `mcp`, `doctor`), strict exit codes (`0/1/2/3`), and `--json` machine-readable output with zero stdout pollution.

## 2. Behavioral Requirements
1. **One-Command Default (`rolltape <url>`):**
   - Runs `plan -> record -> audio -> render` end-to-end with smart defaults (`preset: "16:9"`, `theme: "studio-dark"`, `windowFrame: "macos-dark"`, `audio: "sfx"`, `captions: true`, `keystrokes: true`).
   - Automatically selects default output filename: `rolltape-demo.gif` when `--preset gif`, else `rolltape-demo.mp4`.
   - Supports `--plan <path>` to skip auto-planning and record an existing storyboard directly.
2. **Subcommands:**
   - `rolltape plan <url> [--out rolltape.plan.json] [--ai] [--goal <text>] [--project-dir <dir>] [--json]`
   - `rolltape record --plan <path> [--out .rolltape/session] [--json]`
   - `rolltape render --session <dir> [--out rolltape-demo.mp4] [--preset ...] [--theme ...] [--audio ...] [--json]`
   - `rolltape doctor [--json]` — checks Node >= 22, Playwright Chromium binary, FFmpeg/ffprobe, and optional TTS CLIs.
   - `rolltape mcp` — launches stdio MCP server (implemented in `U09`).
3. **Exit Code Contract (`src/cli/exit-codes.ts`):**
   - `0`: Success.
   - `1`: Pipeline execution error (selector timeout / recording step failure).
   - `2`: Invalid CLI arguments, URL, preset/theme, or Zod schema validation error.
   - `3`: Runtime environment error (unreachable URL, Chromium missing, FFmpeg missing, Remotion render failure).
4. **Zero Stdout Pollution in `--json` Mode:**
   - When `--json` is passed, `stdout` emits strictly a single JSON object (`{ ok: true, ... }` or `{ ok: false, exitCode, error }`). No Clack spinners or ANSI escape codes on `stdout`.

## 3. Edge Cases
- Missing `<url>` without `--plan`: prints help/error and exits `2`.
- Invalid `--preset` or `--theme`: fails fast via Zod validation and exits `2` before launching Chromium.
- `rolltape doctor` reports missing optional TTS CLIs as informational without failing the overall health check.

## 4. Acceptance Criteria
- [ ] `rolltape --version`, `rolltape doctor --json`, `rolltape plan <url> --json`, and invalid-arg exit code `2` verified via unit & real subprocess tests against `dist/cli/index.js`.
- [ ] `runFullPipeline`, `runPlanCommand`, `runRecordCommand`, `runRenderCommand`, `runDoctor`, and `EXIT_CODES` exported cleanly for reuse by `U09` MCP server.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
