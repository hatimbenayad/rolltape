# Unit Spec: U38 — Remotion Floating Overlays, Stat Counter, Interactive Toggle/CTA & Macro-Card Layouts

- **Issue:** #84

## Purpose
Build the high-energy motion-graphics visual & audio layer in `src/studio/` and `src/audio/mixer.ts`:
1. `FloatingOverlays.tsx`: spring-bouncing, parallax-drifting `pill`, `badge`, `notification`, `toggle`, and `sparkle` micro-components rendered on any scene.
2. `StatCountScene.tsx`: Apple-keynote rolling number counter with tilted popping accent badge.
3. `InteractiveHeroScene.tsx`: `toggle-hero` and `cta-click` scenes with a swooping glossy cursor clicking/flipping the interactive control with spring compression, ripple, and sparkle burst.
4. `macro-card` (frameless isolated UI component crop) and `tilted-bleed` (edge-bleeding 3D sweep) layouts in `src/studio/presets.ts` & `RollTapeComposition.tsx`.
5. Synchronized `interactionImpulses` click/toggle/stat-pop SFX in `src/audio/mixer.ts`.

## Acceptance Criteria
1. Pure motion helpers (`computeOverlayMotion`, `formatAnimatedStatValue`, `computeInteractiveCursorState`) are deterministic and seek-safe.
2. `computeWindowLayout` supports `macro-card` and `tilted-bleed`.
3. `RollTapeComposition` renders all 6 scene kinds (`title`, `recording`, `outro`, `stat`, `toggle-hero`, `cta-click`) with `FloatingOverlays`.
4. `test/motion-graphics-studio.test.ts` verifies pure helpers and renders real Remotion PNG stills for `stat`, `toggle-hero`, and `tilted-bleed` with floating overlays.
