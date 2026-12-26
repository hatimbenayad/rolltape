# Implementation Plan: U02 — Zod Schemas & Core Contracts

## File Map
- `src/schema/common.ts` — Shared primitives (`SCHEMA_VERSION`, `HttpUrlSchema`, `BoundingBoxSchema`, `ViewportSchema`, `ModifierKeySchema`, `RollTapeValidationError`, `formatZodError`, `serializeStableJson`).
- `src/schema/plan.ts` — `PlanStepSchema`, `SceneCameraSchema`, `PlanSceneSchema`, `RollTapePlanSchema`, `parsePlan`, `safeParsePlan`.
- `src/schema/telemetry.ts` — `TelemetryEventSchema`, `TelemetrySceneMarkerSchema`, `TelemetryCaptureSchema`, `RollTapeTelemetrySchema`, `parseTelemetry`, `safeParseTelemetry`.
- `src/schema/render-config.ts` — Preset/theme/frame/audio/physics schemas, `RenderConfigSchema`, `DEFAULT_RENDER_CONFIG`, `parseRenderConfig`, `safeParseRenderConfig`.
- `src/schema/index.ts` — Barrel re-exporting all schemas, types, constants, and helpers.
- `test/schema.test.ts` — Exhaustive unit tests covering contracts, defaults, invariants, and error formatting.
