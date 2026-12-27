# Unit Spec: U24 — 3D Perspective WindowFrame, Specular Sheen & iPhone 16 Pro Chrome

- **Issue:** #44
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U18 (`#38`), U22 (`#42`)

## 1. Purpose
Upgrade `src/studio/components/WindowFrame.tsx` and `src/studio/presets.ts` so desktop recordings float in true 3D perspective with a dynamic diagonal specular glass sheen driven by `motion.camera3d`, and `9:16` mobile recordings can be framed inside an authentic brushed-titanium iPhone 16 Pro device shell with a centered Dynamic Island pill and rounded inner screen mask.

## 2. Public Interfaces
- `isIphoneFrameStyle(style: WindowFrameStyle): boolean`
- `getIphoneBezelMetrics(windowWidth: number, windowHeight: number): IphoneBezelMetrics`
- `buildWindow3DTransform(camera3d?: Camera3DFrameState): string | undefined`
- `computeSheenGradient(sheenPos: number, isLight: boolean): string`
- `WindowFrameProps` extended with optional `camera3d?: Camera3DFrameState` and `sheen?: boolean`.

## 3. Acceptance Criteria
1. When `camera3d.enabled` is `true`, `WindowFrame` applies `perspective(<px>) rotateX(<deg>) rotateY(<deg>) rotateZ(<deg>)` on an unclipped 3D stage wrapper while preserving exact 1:1 cursor-to-video pixel alignment inside the content plane.
2. When `camera3d.enabled` is `false` or omitted, no 3D transform or sheen overlay is emitted (`undefined` transform).
3. Specular glass sheen shifts diagonally and deterministically with `camera3d.sheenPos` in `[0, 1]`.
4. `iphone-dark` and `iphone-light` render a brushed titanium frame (`titlebarHeight === 0`), rounded inner OLED screen mask, centered Dynamic Island pill with subtle lens accent, and bottom home indicator bar.
5. Unit tests verify pure 3D/sheen/bezel geometry helpers and a Remotion still test verifies rendering both 3D macOS light framing (`16:9`) and `iphone-dark` (`9:16`) without errors.
