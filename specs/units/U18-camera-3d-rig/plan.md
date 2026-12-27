# Implementation Plan: U18 — 3D Perspective Camera Rig

## File Map
- `src/motion/types.ts` — Add `Camera3DFrameState` interface.
- `src/motion/camera3d.ts` — Pure deterministic `solveCamera3DTimeline` using `stepSpring1D`.
- `src/motion/index.ts` — Export `camera3d.js`.
- `test/camera3d.test.ts` — Mathematical invariant tests for 3D camera rig.
