# Implementation Plan: U14 — Launch Plan Schema

## File Map
- `src/schema/plan.ts` — Add `SceneKindSchema`, `SceneLayoutSchema`, `SceneTransitionSchema`, `TitleAnimationSchema`, raise zoom ceiling to `3.2`, add `spotlight` to click/type/hover steps, extend `PlanSceneSchema` with conditional `recording` step check.
- `src/schema/telemetry.ts` — Mirror optional launch metadata on `TelemetrySceneMarkerSchema` and `spotlight` on `click`/`hover`/`focus` events, raise `ZoomHintSchema` ceiling to `3.2`.
- `test/schema.test.ts` — Add unit tests for multi-kind scenes, layouts, transitions, spotlight steps, macro zoom bounds, and `v0.1.0` backward compatibility.
