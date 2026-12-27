# Unit Spec: U30 — MCP Server Launch Mode Upgrade (`plan_demo`, `render_video`, `inspect_frame`)

- **Issue:** #50
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U29 (`#49`)

## 1. Purpose
Upgrade `src/mcp/tools.ts` (and `RenderStillResult` metadata in `src/studio/`) so coding agents using Claude Code, Cursor, Codex, or Antigravity can plan, render, and visually inspect `--style launch` videos natively over MCP stdio.

## 2. Public Interfaces
- `plan_demo` tool args extended with `style`, `pacing`, and `viewport`.
- `render_video` tool args extended with `style`, `pacing`, `brand`, `bgm`, `camera3d`, `spotlight`, plus all 8 `StudioThemeSchema` values and all 6 `WindowFrameStyleSchema` values (with smart Launch Mode defaults when `style === "launch"`).
- `inspect_frame` tool args extended with `style`, `windowFrame`, `camera3d`, `spotlight`, `brand`, and its JSON metadata block returns `sceneKind`, `sceneLayout`, `camera3d`, and `spotlightActive` alongside the native PNG image block.

## 3. Acceptance Criteria
1. `plan_demo` with `style: "launch"` returns a launch-enriched plan with `title` hook and `outro` CTA scenes.
2. `render_video` accepts `style`, `pacing`, `brand`, `bgm`, `camera3d`, `spotlight`, and all new themes/device frames.
3. `inspect_frame` on a session returns native PNG image data plus `sceneKind`, `sceneLayout`, `camera3d`, and `spotlightActive` metadata.
4. In-memory MCP integration tests in `test/mcp-launch.test.ts` verify `plan_demo`, `render_video`, and `inspect_frame` in launch mode.
