# Unit Spec: U06 — Remotion Studio Compositor (Framing, Backgrounds, HUD & Captions)

- **Issue:** `#7`
- **Milestone:** `v0.2.0 - Studio Motion & Audio`
- **Dependencies:** `#5` (`U04`), `#6` (`U05`)

## 1. Objective
Implement `src/studio/` using Remotion (TypeScript/React) + FFmpeg to composite recorded CFR 60fps video + `telemetry.json` + `MotionTimeline` into publication-grade 60fps MP4 (`16:9`, `1:1`, `9:16`) and 2-pass palette-optimized README `gif` outputs, plus single-frame PNG rendering (`renderStudioStill`) for visual inspection.

## 2. Behavioral Requirements
1. **Presets & Geometry (`src/studio/presets.ts`):**
   - `16:9`: `1920x1080`, `60fps`, MP4 (H.264 `yuv420p`).
   - `1:1`: `1080x1080`, `60fps`, MP4.
   - `9:16`: `1080x1920`, `60fps`, MP4.
   - `gif`: `960x540` intermediate render -> 2-pass FFmpeg `palettegen`/`paletteuse` (`20fps`, Floyd-Steinberg dithering).
   - Computes exact centered macOS window box fitting inside canvas padding + caption safe zone while preserving recorded viewport aspect ratio.
2. **Curated Studio Themes (`src/studio/themes.ts`):**
   - Five crafted studio backdrops: `studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`, each defining mesh gradients, caption pill contrast palette, and subtle accent tint.
3. **Remotion React Composition (`src/studio/RollTapeComposition.tsx` & `components/`):**
   - `WindowFrame`: renders `macos-dark`, `macos-light`, `minimal`, or `none` chrome (traffic lights, clean host/path pill, rounded corners, hairline border, layered soft elevation shadow).
   - Camera transform container applies `translate(translateXRatio, translateYRatio) scale(scale)` around `(50%, 50%)` inside the clipped window body.
   - `SyntheticCursor`: crisp high-contrast SVG pointer + counter-scaled zoom clarity + velocity tilt + click compression + expanding radial ripple rings locked to logical viewport coordinates.
   - `KeystrokeHud`: translucent glass keystroke/shortcut pill (`⌘ K`, typed text preview) with smooth opacity fade.
   - `CaptionBar`: high-contrast animated lower-third caption pill synchronized to scene markers.
   - Supports optional mixed audio track (`audioUrl`) via Remotion `<Audio>`.
4. **Programmatic Renderer (`src/studio/renderer.ts`, `src/studio/media-server.ts`, `src/studio/gif-encoder.ts`):**
   - Serves local `raw.mp4` and optional `audio.wav` over a Range-capable ephemeral `127.0.0.1` HTTP server so Chromium/Remotion never hits `file://` restrictions on Windows/Linux/macOS.
   - Caches the Remotion webpack bundle in-process for fast repeated renders/stills.
   - Exposes `renderStudioVideo(options)` with progress callbacks and `renderStudioStill(options)` for single-frame PNG inspection.

## 3. Edge Cases
- Optional `audioPath` absent: renders cleanly without audio stream.
- `preset === "gif"`: cleans up temporary intermediate MP4 after 2-pass palette GIF encoding succeeds.
- Windows path normalization: all entrypoints and local media routes work cleanly on Windows backslashes and POSIX slashes.

## 4. Acceptance Criteria
- [ ] `renderStudioVideo`, `renderStudioStill`, `encodePaletteGif`, `STUDIO_THEMES`, `RENDER_PRESETS`, `computeWindowLayout` exported from `src/studio/index.ts`.
- [ ] Unit tests verify preset specs, theme palette contrast definitions, and window fit math across `16:9`, `1:1`, `9:16`, and `gif`.
- [ ] Real integration test renders a PNG still AND a short MP4 + GIF from a recorded fixture clip and validates dimensions/codec via `ffprobe`.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings locally and in CI.
