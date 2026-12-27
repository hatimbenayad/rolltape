# Implementation Plan: U30 — MCP Launch Tools Upgrade

## File Map
- `src/studio/types.ts` — Add `sceneKind`, `sceneLayout`, `camera3d`, and `spotlightActive` to `RenderStillResult`.
- `src/studio/renderer.ts` — Populate the new launch metadata fields on `renderStudioStill` output.
- `src/mcp/tools.ts` — Upgrade `plan_demo`, `render_video`, and `inspect_frame` schemas & handlers for full v0.2.0 Launch Mode support.
- `test/mcp-launch.test.ts` — In-memory MCP client/server integration tests for `plan_demo (style: "launch")`, `inspect_frame` launch metadata (`sceneKind`, `sceneLayout`, `camera3d`, `spotlightActive`), and `render_video` launch parameters.
