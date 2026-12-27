# Unit Spec: U32 — Self-Recorded `v0.2.0` Launch Trailer (`16:9` + `9:16` + GIF), Visual QA & README Showcase

- **Issue:** #52
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U30 (`#50`), U31 (`#51`)

## 1. Purpose
Prove the complete `v0.2.0` Launch Video Engine end-to-end against the bundled PulseBoard demo app (`fixtures/demo-app/`):
1. Add `test/launch-e2e.test.ts` validating `--style launch --pacing launch --bgm auto` end-to-end (`16:9` MP4 with audio + `9:16` iPhone frame + hook title still + zoomed 3D spotlight still).
2. Upgrade `scripts/generate-hero-demo.ts` to self-record PulseBoard in `--style launch` (`apple-clean`, `macos-light`, 3D perspective, focus spotlight, kinetic hook & outro) and regenerate `assets/hero-demo.gif` and `assets/hero-preview.png`.
3. Visually inspect rendered keyframes via `read_file` to confirm visual quality before committing.
4. Refresh `README.md` and `llms.txt` for `v0.2.0` Launch Mode.

## 2. Acceptance Criteria
1. `test/launch-e2e.test.ts` passes end-to-end on PulseBoard verifying `16:9` launch MP4 with audio (`h264`, `hasAudio: true`), hook `title` still (`sceneKind: "title"`), active 3D + spotlight recording still (`camera3d.enabled: true`, `spotlightActive: true`), and `9:16` `iphone-dark` still (`1080x1920`).
2. `assets/hero-demo.gif` and `assets/hero-preview.png` are regenerated using `rolltape` `--style launch` and visually verified.
3. `README.md` and `llms.txt` accurately document Launch Mode (`--style launch`), all 8 themes, all 6 macOS/iPhone frames, 3D camera, focus spotlight, kinetic titles, and BGM auto-ducking.
4. Full `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass green.
