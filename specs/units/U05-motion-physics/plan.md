# Implementation Plan: U05 — Motion Engine

## File Map
- `src/motion/types.ts` — Pure frame/timeline state interfaces (`CursorFrameState`, `CameraFrameState`, `KeystrokeHudState`, `CaptionFrameState`, `ZoomImpulse`, `MotionFrame`, `MotionTimeline`).
- `src/motion/bezier.ts` — Cubic Bézier math, asymmetric human cursor easing, Fitts'-law duration calculator, perpendicular arc control-point generator.
- `src/motion/cursor-engine.ts` — Waypoint extraction/coalescing and per-frame synthetic cursor + click scale/ripple evaluator.
- `src/motion/spring.ts` — Sub-stepped 2nd-order spring integrator and strict `clampFocusPoint` viewport edge guard.
- `src/motion/camera-engine.ts` — Focus cluster builder (typing-burst hold extension + merge window), spring camera trajectory solver, and `ZoomImpulse` detector.
- `src/motion/timeline.ts` — Keystroke HUD & caption evaluators + top-level `computeMotionTimeline`.
- `src/motion/index.ts` — Barrel exports.
- `test/motion.test.ts` — Mathematical invariant tests (determinism, zero NaNs, exact click arrival, edge-clamping at extreme corners, spring convergence, zoom merge/hold, HUD/caption fade curves, disabled flags).
