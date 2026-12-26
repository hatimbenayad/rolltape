# Unit Spec: U11 — Bundled Demo App Fixture & E2E Visual/Pipeline Regression Suite

- **Issue:** `#12`
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Dependencies:** `#9` (`U08`), `#10` (`U09`)

## 1. Objective
Create a polished, zero-network-dependency interactive web app fixture (`fixtures/demo-app/`) and an automated end-to-end regression suite (`test/e2e.test.ts`) proving `rolltape` converts a live localhost app into a valid H.264 MP4 with procedural SFX audio, a 2-pass palette README GIF, and visually verifiable studio still frames.

## 2. Behavioral Requirements
1. **Self-Contained Demo App (`fixtures/demo-app/index.html` & `server.ts`):**
   - Zero external CDN dependencies (works 100% offline in CI and local dev).
   - Interactive Linear/Raycast-inspired workspace ("PulseBoard") featuring:
     - Interactive navigation tabs (`Sprint Board`, `Analytics`, `Releases`) with real view switching and inline SVG velocity charts.
     - Live task composer (`[data-testid="task-input"]` + `[data-testid="new-task-btn"]`) inserting animated cards and updating KPI counters + toast notification.
     - Interactive priority filter pills and dark/light theme switch.
   - `startDemoAppServer()` launches an ephemeral `127.0.0.1` HTTP server and returns `{ url, close }`.
2. **End-to-End Regression Suite (`test/e2e.test.ts`):**
   - Runs `runFullPipeline` against the live fixture server (`discover -> plan -> record -> procedural SFX audio -> Remotion render`).
   - Asserts output MP4 via `ffprobe`: `codec === "h264"`, `width === 1920`, `height === 1080`, `hasAudio === true`, `durationMs > 1500`.
   - Renders a README `gif` from the same recorded session via `runRenderCommand` and asserts valid `GIF89a` magic header and non-trivial file size.
   - Renders a zoomed studio still (`renderStudioStill`) at an active click timestamp and verifies PNG magic bytes, `1920x1080` dimensions, and `cameraScale > 1.1`.

## 3. Acceptance Criteria
- [ ] `fixtures/demo-app/index.html` and `fixtures/demo-app/server.ts` work 100% offline.
- [ ] `test/e2e.test.ts` runs end-to-end and passes locally and in GitHub Actions CI.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
