# Implementation Plan: U04 — Playwright Retina Recorder & Telemetry

## File Map
- `src/record/types.ts` — `RecordOptions`, `RecordResult`, `MediaProbeResult`, `RecordingError`.
- `src/record/telemetry-collector.ts` — Pure monotonic `TelemetryCollector` class, `formatKeyDisplay`, `computeEvenVideoSize`.
- `src/record/media-normalizer.ts` — `checkFfmpegAvailable`, `normalizeVideoToCfr60`, `probeMedia` wrapping `ffmpeg`/`ffprobe` via `node:child_process`.
- `src/record/browser-runner.ts` — Playwright 2x Retina runner (`recordFlow`) executing all 7 plan step types, hiding OS cursor, syncing timestamps, normalizing media, and writing session artifacts.
- `src/record/index.ts` — Barrel exports.
- `test/record.test.ts` — Unit tests for collector/helpers + real end-to-end Playwright + FFmpeg recording test against a local interactive HTTP app.
