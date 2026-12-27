# Tasks & Verification Checklist: U30

- [x] Create branch `feat/50-mcp-launch-tools` from `develop`.
- [x] Author `specs/units/U30-mcp-launch-tools/{spec,plan,tasks}.md`.
- [x] Extend `RenderStillResult` in `src/studio/types.ts` and `src/studio/renderer.ts` with `sceneKind`, `sceneLayout`, `camera3d`, `spotlightActive`.
- [x] Upgrade `plan_demo`, `render_video`, and `inspect_frame` in `src/mcp/tools.ts`.
- [x] Add `test/mcp-launch.test.ts` covering all new MCP launch parameters and metadata.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #50`), wait for green `ci`, squash-merge into `develop`.
