# Implementation Plan: U15 — Launch RenderConfig Schema

## File Map
- `src/schema/render-config.ts` — Add `RenderStyleSchema`, `RenderPacingSchema`, new theme/frame enum values, `Camera3DConfigSchema`, `SpotlightConfigSchema`, `BrandWatermarkConfigSchema`, `BgmConfigSchema`, and raise zoom ceiling to `3.2`.
- `src/studio/themes.ts` & `src/studio/RollTapeComposition.tsx` — Add `getThemePalette(theme: StudioTheme)` resolver so `StudioTheme` expansion stays type-safe before `U22` registers the 3 living bright themes.
- `test/schema.test.ts` — Unit tests covering all new launch config schemas, defaults, `bgm.file` path requirement, and invalid bounds.
