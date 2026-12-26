# Unit Spec: U09 — MCP Server (`rolltape mcp`) for Coding Agents

- **Issue:** `#10`
- **Milestone:** `v0.3.0 - MCP, Skill & Launch`
- **Dependencies:** `#9` (`U08`)

## 1. Objective
Implement a `stdio` Model Context Protocol server (`src/mcp/`) wired to `rolltape mcp` exposing 5 strongly-typed tools (`discover_app`, `plan_demo`, `record_flow`, `render_video`, `inspect_frame`) so coding agents (Claude Code, Cursor, Codex, Antigravity) can autonomously discover, plan, record, render, and visually inspect localhost product demos.

## 2. Behavioral Requirements
1. **Zero Stdout Pollution:**
   - Uses `StdioServerTransport`; never writes logs or banners to `stdout`.
2. **Registered Tools (`MCP_TOOL_NAMES`):**
   - `discover_app`: inspects `url` (+ optional `projectDir`, `maxElements`) and returns structured JSON discovery results.
   - `plan_demo`: generates and writes `rolltape.plan.json` for `url` (+ optional `outPath`, `goal`, `maxScenes`, `useAi`).
   - `record_flow`: accepts either `planPath` or inline `plan` JSON + optional `workDir` and emits `raw.mp4` + `telemetry.json`.
   - `render_video`: composites a recorded `sessionDir` into 60fps MP4 or palette GIF with selectable `preset`, `theme`, `windowFrame`, `audio`, `captions`, `keystrokes`.
   - `inspect_frame`: accepts either `sessionDir` (renders full Studio still via `renderStudioStill` at `timestampMs` or `sceneIndex`) OR `videoPath` (extracts PNG frame via FFmpeg at `timestampMs`) and returns BOTH a native MCP `image` (`image/png` base64) block and a JSON metadata `text` block.
3. **Structured Error Handling:**
   - Tool errors catch cleanly and return `{ isError: true, content: [{ type: "text", text: JSON.stringify({ ok: false, error }) }] }` without terminating the MCP server process.
4. **CLI Wiring:**
   - `rolltape mcp` in `src/cli/index.ts` invokes `startMcpServer()`.

## 3. Edge Cases
- `record_flow` called with neither `planPath` nor `plan`: returns structured `isError: true` response.
- `inspect_frame` called with neither `sessionDir` nor `videoPath`: returns structured `isError: true` response.
- `sceneIndex` out of range in `inspect_frame`: clamps cleanly to valid scene range.

## 4. Acceptance Criteria
- [ ] `createRollTapeMcpServer`, `startMcpServer`, `MCP_TOOL_NAMES` exported from `src/mcp/index.ts`.
- [ ] In-memory MCP client/server integration tests prove all 5 tools register cleanly, execute against a local fixture, return valid PNG image blocks from `inspect_frame`, and handle errors gracefully.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
