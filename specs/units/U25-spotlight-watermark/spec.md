# Unit Spec: U25 — Focus Spotlight Vignette, Accent Rim Glow & Corner Brand Watermark

- **Issue:** #45
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U19 (`#39`), U22 (`#42`)

## 1. Purpose
Add two opt-in launch compositor overlays under `src/studio/components/`:
1. `FocusSpotlight.tsx`: Renders an SVG `evenodd` cutout vignette dimming surrounding UI while keeping the active `targetBox` crisp with a glowing accent rim inside the zoomed video plane (beneath the synthetic cursor).
2. `BrandWatermark.tsx`: Renders a clean theme-aware corner brand badge (`brand.name` + optional `brand.badge`) at `top-left`, `top-right`, `bottom-left`, or `bottom-right`.

## 2. Public Interfaces
- `buildSpotlightCutoutPath(normBox, width, height, borderRadiusPx): { d: string; x: number; y: number; width: number; height: number; radius: number }`
- `getBrandPositionStyle(position: BrandPosition, insetPx: number): Pick<React.CSSProperties, "top" | "bottom" | "left" | "right">`
- `<FocusSpotlight spotlight width height accentColor />`
- `<BrandWatermark brand theme canvasWidth />`

## 3. Acceptance Criteria
1. `FocusSpotlight` returns `null` when `!spotlight.active || spotlight.opacity <= 0.005` (zero overhead when disabled).
2. Active spotlight renders an SVG `fillRule="evenodd"` cutout dimming outside `normBox` at `spotlight.opacity` and draws a subtle accent rim around the un-dimmed cutout.
3. `BrandWatermark` returns `null` when neither `brand.name` nor `brand.badge` is configured, and positions accurately in all 4 corners with theme-appropriate light/dark contrast.
4. Unit tests cover cutout path geometry and corner positioning, plus a Remotion still render test verifies spotlight + brand watermark composition.
