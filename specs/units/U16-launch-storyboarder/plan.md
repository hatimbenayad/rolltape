# Implementation Plan: U16 — Launch Storyboarder

## File Map
- `src/discover/types.ts` — Add optional `style?: RenderStyle` and `pacing?: RenderPacing` to `PlanOptions`.
- `src/discover/salience.ts` — Add `extractAppName`, launch hook/outro synthesis, and layout cycling in `buildDeterministicPlan`.
- `src/discover/planner.ts` — Forward `style` and `pacing` to `buildDeterministicPlan`.
- `src/record/telemetry-collector.ts` & `src/record/browser-runner.ts` — Preserve launch scene metadata in `telemetry.scenes` and skip step execution for `title`/`outro` scenes.
- `test/discover.test.ts` — Unit tests verifying launch hook/outro generation, layout variety, studio invariance, and destructive exclusion.
