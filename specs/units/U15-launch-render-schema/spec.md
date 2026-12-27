# Unit Spec: U15 — Launch RenderConfig Schema (Style, Pacing, 3D Camera, Bright Themes, iPhone Frames & BGM)

- **Issue:** `#35`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#33` (`U13`)

## 1. Objective
Extend `RenderConfigSchema` (`src/schema/render-config.ts`) with backward-compatible contracts for Launch Video Engine styling, pacing, 3D camera physics, focus spotlight vignette, corner brand watermark, BGM audio bed, bright editorial themes (`apple-clean`, `pastel-aurora`, `violet-glow`), mobile device frames (`iphone-dark`, `iphone-light`), and macro zoom up to `3.2x`.

## 2. Behavioral Requirements
1. **New Top-Level Modes & Enum Values:**
   - `RenderStyleSchema`: `"studio" | "launch"` (default `"studio"`).
   - `RenderPacingSchema`: `"demo" | "launch"` (default `"demo"`).
   - `StudioThemeSchema`: adds `"apple-clean"`, `"pastel-aurora"`, `"violet-glow"`.
   - `WindowFrameStyleSchema`: adds `"iphone-dark"`, `"iphone-light"`.
2. **Structured Launch Sub-Configs:**
   - `Camera3DConfigSchema`: `enabled` (default `false`), `perspectivePx` (`600..3000`, default `1600`), `entrancePitchDeg` (`-30..30`, default `10`), `entranceYawDeg` (`-30..30`, default `-12`), `clickTiltDeg` (`0..18`, default `6`), `sheen` (default `true`).
   - `SpotlightConfigSchema`: `enabled` (default `false`), `dimOpacity` (`0..0.85`, default `0.34`), `radiusPaddingPx` (`0..48`, default `10`).
   - `BrandWatermarkConfigSchema`: `name` (optional), `badge` (optional), `position` (`"top-left" | "top-right" | "bottom-left" | "bottom-right"`, default `"top-left"`).
   - `BgmConfigSchema`: `mode` (`"off" | "auto" | "file"`, default `"off"`), `path` (optional, required when `mode === "file"`), `volume` (`0..1`, default `0.24`), `duckDb` (`-24..0`, default `-6`).
3. **Macro Zoom Ceiling:**
   - `ZoomPhysicsConfigSchema.defaultFocusZoom` and `maxZoom` allow up to `3.2`, preserving `maxZoom >= defaultFocusZoom`.

## 3. Acceptance Criteria
- [ ] `parseRenderConfig()` with empty `{}` preserves all `v0.1.0` defaults identically (`style: "studio"`, `pacing: "demo"`, `camera3d.enabled: false`, `spotlight.enabled: false`, `bgm.mode: "off"`).
- [ ] `bgm.mode === "file"` without `path` fails cleanly with Zod validation error.
- [ ] Macro zoom `3.2` passes; `3.5` fails.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
