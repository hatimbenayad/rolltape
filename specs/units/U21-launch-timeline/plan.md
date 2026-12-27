# Implementation Plan: U21 — Unified Multi-Kind Launch Timeline

## File Map
- `src/motion/types.ts` — Add `TitleImpulse`, `TimelineSceneSegment`, `SceneFrameMeta`, and extend `MotionFrame` + `MotionTimeline`.
- `src/motion/timeline.ts` — Implement multi-kind scene stitcher, launch pacing spring resolver, and unified `computeMotionTimeline`.
- `test/launch-timeline.test.ts` — Unit tests for multi-kind stitching, `videoTimeMs` alignment, impulses, and launch pacing spring profiles.
