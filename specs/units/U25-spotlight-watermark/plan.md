# Implementation Plan: U25 — Focus Spotlight & Brand Watermark

## File Map
- `src/studio/components/FocusSpotlight.tsx` — Pure `buildSpotlightCutoutPath` helper + SVG `evenodd` cutout vignette and accent rim overlay.
- `src/studio/components/BrandWatermark.tsx` — Pure `getBrandPositionStyle` helper + theme-aware frosted corner brand badge.
- `src/studio/RollTapeComposition.tsx` — Mount `<FocusSpotlight />` inside the zoomed video container (below `<SyntheticCursor />`) and `<BrandWatermark />` at canvas level.
- `src/studio/index.ts` — Re-export `buildSpotlightCutoutPath` and `getBrandPositionStyle`.
- `test/spotlight-watermark.test.ts` — Pure geometry/position tests + Remotion still render verification comparing spotlight+brand vs plain still.
