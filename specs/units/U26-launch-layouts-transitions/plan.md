# Implementation Plan: U26 — Launch Layouts & Transition Composition

## File Map
- `src/studio/presets.ts` — Add `CopyRect`, `layoutMode`, and `split-left` / `split-right` / `headline-top` layout geometry in `computeWindowLayout`.
- `src/studio/components/SceneCopyOverlay.tsx` — Kinetic editorial headline & subtitle column/header paired with `split-left`, `split-right`, and `headline-top` layouts.
- `src/studio/RollTapeComposition.tsx` — Add `buildTransitionStageStyle`, wrap foreground stage in transition envelope, mount `<SceneCopyOverlay />`, and sequence `<OffthreadVideo>` per recording segment via `<Sequence>` + `startFrom`.
- `src/studio/index.ts` — Re-export `buildTransitionStageStyle`.
- `test/launch-layouts-transitions.test.ts` — Layout geometry unit tests, transition style unit tests, and full multi-scene launch MP4 render + `ffprobe` verification.
