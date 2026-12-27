# Unit Spec: U26 — Split-Screen, Headline-Top Layouts & Whip-Blur Transition Composition

- **Issue:** #46
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U21 (`#41`), U23 (`#43`), U24 (`#44`), U25 (`#45`)

## 1. Purpose
Upgrade `src/studio/presets.ts` and `src/studio/RollTapeComposition.tsx` to compose full multi-kind launch videos:
1. Extend `computeWindowLayout` to compute non-overlapping window and copy rectangles for `center`, `split-left`, `split-right`, and `headline-top` layouts (gracefully stacking vertically on portrait `9:16` canvases).
2. Add `SceneCopyOverlay.tsx` for staggered kinetic headline/subtitle callouts beside or above the 3D app window.
3. Sequence `<OffthreadVideo>` cleanly across interstitial `title` / `outro` scenes using Remotion `<Sequence from={...} durationInFrames={...}>` + `startFrom` offset alignment so source video frames stay 100% locked to `motion.videoTimeMs`.
4. Apply `TransitionFrameState` directional offset, motion blur, scale, and opacity envelopes at scene seams via pure `buildTransitionStageStyle`.

## 2. Public Interfaces
- `WindowLayout` extended with `layoutMode: SceneLayout` and optional `copyRect: { x, y, width, height, align }`.
- `computeWindowLayout({ ..., layout?: SceneLayout })` (defaults to `"center"`).
- `buildTransitionStageStyle(transition: TransitionFrameState): React.CSSProperties`
- `<SceneCopyOverlay scene copyRect theme canvasWidth />`

## 3. Acceptance Criteria
1. `computeWindowLayout` supports `center`, `split-left`, `split-right`, and `headline-top`, keeping both window and copy rectangles inside canvas bounds and non-overlapping in split layouts.
2. `RollTapeComposition` sequences `<OffthreadVideo>` via `<Sequence>` + `startFrom` aligned to `timeline.segments`, preventing timestamp drift after `title` / `outro` interstitial scenes.
3. `buildTransitionStageStyle` returns `{}` when `!transition.active` and applies `translate3d`, `scale`, `blur()`, and `opacity` during active whip-pan/blur-zoom/fade transitions.
4. Integration test renders a complete 3-scene launch MP4 (`title` hook -> `split-left` 3D recording with spotlight -> `outro` CTA with `whip-left` & `blur-zoom` transitions) and verifies codec, dimensions, and multi-scene duration via `ffprobe`.
