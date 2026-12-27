# Implementation Plan: U24 — 3D Perspective WindowFrame & iPhone Chrome

## File Map
- `src/studio/presets.ts` — Return `titlebarHeight = 0` for `iphone-dark` and `iphone-light`.
- `src/studio/components/WindowFrame.tsx` — Add pure helpers (`isIphoneFrameStyle`, `getIphoneBezelMetrics`, `buildWindow3DTransform`, `computeSheenGradient`), outer 3D perspective stage, diagonal glass sheen layer, and `iphone-dark`/`iphone-light` titanium device shell.
- `src/studio/RollTapeComposition.tsx` — Pass `camera3d={motion.camera3d}` and `sheen={config.camera3d.sheen}` into `WindowFrame`.
- `src/studio/index.ts` — Re-export pure 3D/iPhone helpers.
- `test/window-frame-3d.test.ts` — Pure helper unit tests + Remotion `renderStillImage` verification for 3D tilt (`16:9`) and `iphone-dark` (`9:16`).
