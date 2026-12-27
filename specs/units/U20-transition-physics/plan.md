# Implementation Plan: U20 — Directional Whip-Pan & Blur-Zoom Transitions

## File Map
- `src/motion/types.ts` — Add `TransitionFrameState` and `TransitionImpulse`.
- `src/motion/transitions.ts` — Implement `createIdentityTransition`, `evaluateTransitionAt`, and `solveTransitionTimeline`.
- `src/motion/index.ts` — Export `transitions.js`.
- `test/transitions.test.ts` — Mathematical invariant tests for all 5 transition modes.
