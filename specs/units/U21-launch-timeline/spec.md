# Unit Spec: U21 — Unified Multi-Kind Timeline Orchestrator & Launch Pacing Spring Profiles

- **Issue:** `#41`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#38` (`U18`), `#39` (`U19`), `#40` (`U20`)

## 1. Objective
Upgrade `src/motion/timeline.ts` (`computeMotionTimeline`) to unify `"title"`, `"recording"`, and `"outro"` scenes into a single deterministic 60fps `MotionTimeline` carrying `segments`, exact `videoTimeMs`, `camera3d`, `spotlight`, `transition`, `sceneProgress`, `transitionImpulses`, `titleImpulses`, and `--pacing launch` physics profiles — while preserving 100% backward compatibility for all `v0.1.0` studio recordings.

## 2. Behavioral Requirements
1. **Multi-Kind Scene Stitching (`TimelineSceneSegment`):**
   - `"title"` and `"outro"` scenes consume `durationMs` (default `1800ms`) on the output timeline with `videoTimeMs = null` and emit `TitleImpulse` events.
   - `"recording"` scenes consume their recorded span (`endMs - startMs`, extending final recording scene to `capture.durationMs` if trailing frames exist) and map output frames cleanly to source `videoTimeMs`.
   - Recording-only (`v0.1.0`) telemetry keeps `durationMs === capture.durationMs` and `videoTimeMs === tMs`.
2. **Unified Physics Composition:**
   - Evaluates `CursorEngine`, `solveCameraTimeline`, `solveCamera3DTimeline`, `solveSpotlightTimeline`, and `solveTransitionTimeline` against source-aligned video frames and stitched scene seams.
3. **Launch Pacing Spring Profiles:**
   - When `config.pacing === "launch"`, applies snappier launch defaults (`stiffness: 210`, `damping: 24`, `maxZoom >= 2.8`, `minTravelMs: 160`, `maxTravelMs: 420`) unless explicitly customized.

## 3. Acceptance Criteria
- [ ] All existing `test/motion.test.ts` invariants pass untouched.
- [ ] `test/launch-timeline.test.ts` proves exact total duration (`hook + recording + outro`), `videoTimeMs === null` during title/outro, exact `videoTimeMs` offset during recording, `titleImpulses` & `transitionImpulses` counts, and faster launch spring convergence.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
