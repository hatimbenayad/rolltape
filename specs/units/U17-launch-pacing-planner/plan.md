# Implementation Plan: U17 — Launch Pacing Profile & Macro Hints

## File Map
- `src/discover/salience.ts` — Add `PacingProfile`, `PACING_PROFILES`, `getPacingProfile`, and wire pacing timings, macro zoom, spotlight hints, and scene transitions in `buildDeterministicPlan`.
- `test/discover.test.ts` — Unit tests comparing `demo` vs `launch` pacing budgets, macro zoom values, `spotlight: true`, and transitions.
