# Implementation Plan: U23 — Kinetic Typography Scene Engine

## File Map
- `src/studio/components/KineticTitleScene.tsx` — Pure `computeKineticWordState`, `computeCaretText`, and `KineticTitleScene` React component.
- `src/studio/RollTapeComposition.tsx` — Render `<KineticTitleScene />` for `"title"` and `"outro"` scenes.
- `src/studio/index.ts` — Export kinetic title helpers.
- `test/kinetic-title.test.ts` — Unit tests for `blur-reveal`, `caret-type`, `pop`, plus real Remotion PNG still check.
