# Implementation Plan: U06 — Remotion Studio Compositor

## Dependencies to Add
- `react`, `react-dom`, `remotion`, `@remotion/bundler`, `@remotion/renderer` in `dependencies`; `@types/react`, `@types/react-dom` in `devDependencies`.
- Include `src` in `package.json` `files` (or `src/studio`, `src/motion`, `src/schema`) so runtime Remotion bundling works in published npm packages.

## File Map
- `src/studio/types.ts` — `RollTapeCompositionProps`, `RenderVideoOptions`, `RenderVideoResult`, `RenderStillOptions`, `RenderStillResult`, `StudioRenderError`.
- `src/studio/presets.ts` — `RENDER_PRESETS` (`16:9`, `1:1`, `9:16`, `gif`) and `computeWindowLayout`.
- `src/studio/themes.ts` — `STUDIO_THEMES` (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`).
- `src/studio/components/WindowFrame.tsx` — macOS dark/light/minimal/none window bezel & elevation shadow.
- `src/studio/components/SyntheticCursor.tsx` — Crisp SVG pointer + click ripple rings.
- `src/studio/components/KeystrokeHud.tsx` — Translucent glass keystroke / shortcut pill HUD.
- `src/studio/components/CaptionBar.tsx` — Animated lower-third caption pill.
- `src/studio/RollTapeComposition.tsx` — Top-level Remotion composition wiring `<OffthreadVideo>`, camera transform, cursor, HUD, captions, and optional `<Audio>`.
- `src/studio/Root.tsx` & `src/studio/remotion-entry.tsx` — Remotion root & `registerRoot` entrypoint.
- `src/studio/media-server.ts` — Ephemeral Range-capable localhost HTTP server for local MP4/WAV assets.
- `src/studio/gif-encoder.ts` — FFmpeg 2-pass `palettegen` / `paletteuse` GIF encoder.
- `src/studio/renderer.ts` — Cached Remotion bundler + `renderStudioVideo` + `renderStudioStill`.
- `src/studio/index.ts` — Barrel exports.
- `test/studio.test.ts` — Unit tests for layouts/themes/presets + real Remotion still PNG + MP4 + GIF render test.
