# Implementation Plan: U19 — Focus Spotlight & Macro Zoom Engine

## File Map
- `src/motion/types.ts` — Add `SpotlightFrameState`.
- `src/motion/spotlight-engine.ts` — Pure `solveSpotlightTimeline` and `createInactiveSpotlight`.
- `src/motion/index.ts` — Export `spotlight-engine.js`.
- `test/spotlight.test.ts` — Unit tests for spotlight fade envelopes, normalized box bounds, typing hold, disabled state, and `3.2x` macro-zoom corner clamping.
