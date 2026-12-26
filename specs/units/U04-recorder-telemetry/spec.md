# Unit Spec: U04 — Playwright Retina Recorder & Action Telemetry Engine

- **Issue:** `#5`
- **Milestone:** `v0.1.0 - Core Pipeline`
- **Dependencies:** `#3` (`U02`), `#4` (`U03`)

## 1. Objective
Implement `src/record/` to execute any validated `RollTapePlan` inside a 2x Retina headless Chromium browser with the OS cursor hidden, normalize the raw recording into a frame-accurate constant-60fps (`CFR`) H.264 `raw.mp4` (with initial blank page-load pre-roll trimmed), and emit a synchronized, schema-valid `telemetry.json`.

## 2. Behavioral Requirements
1. **2x Retina Browser Context & OS Cursor Hiding:**
   - Launches headless Chromium with `viewport = { width, height }` and `deviceScaleFactor` from `plan.viewport`.
   - Computes even-dimension recording surface (`computeEvenVideoSize`) preserving viewport aspect ratio up to `maxVideoWidth` (default `1920`).
   - Injects `* , *::before, *::after { cursor: none !important; }` via `context.addInitScript` so the native cursor stays hidden across route navigations.
2. **Zero-Blank Pre-Roll & Clock Sync:**
   - Navigates to `plan.meta.url` and waits for bounded settle BEFORE starting Scene 1.
   - Measures exact `trimStartSec` offset from video capture start to Scene 1 start (`tMs = 0`), then trims via FFmpeg so frame `0` of `raw.mp4` aligns with `tMs = 0` in `telemetry.json`.
3. **Deterministic Action Execution & Telemetry Emission:**
   - Executes all 7 `PlanStep` actions: `click`, `type`, `hover`, `scroll`, `press`, `wait`, `navigate`.
   - Emits monotonic `TelemetryEvent`s (`scene`, `pointer`, `click`, `hover`, `key`, `scroll`, `focus`) with exact logical viewport coordinates and target `BoundingBox`.
   - Smoothly animates `scroll` steps in incremental chunks rather than instant jumps.
   - Types character-by-character with configured `delayMs`, emitting individual `key` events for tactile keystroke SFX and HUD rendering.
4. **FFmpeg 60fps CFR Normalization & Probing:**
   - Transcodes Playwright WebM into CFR 60fps (`-r 60 -vsync cfr -g 15 -pix_fmt yuv420p -movflags +faststart`) `raw.mp4`.
   - Probes resulting `raw.mp4` with `ffprobe` to record accurate `durationMs`, dimensions, and FPS in `telemetry.json`.
5. **Session Artifacts:**
   - Writes `rolltape.plan.json`, `raw.mp4`, and `telemetry.json` inside `workDir`.

## 3. Edge Cases
- Missing `ffmpeg` / `ffprobe` binary: throws typed `RecordingError` with install instructions.
- Selector missing or hidden during execution: throws typed `RecordingError` naming the scene ID, step index, and selector.
- Trim offset exceeding raw recording duration (very short recording): clamps safely to `0`.
- Non-monotonic clock jitter: `TelemetryCollector` enforces strictly non-decreasing `tMs`.

## 4. Acceptance Criteria
- [ ] `recordFlow`, `TelemetryCollector`, `normalizeVideoToCfr60`, `probeMedia`, `checkFfmpegAvailable` exported from `src/record/index.ts`.
- [ ] Recorded `raw.mp4` is valid H.264 CFR 60fps with even dimensions verified by `ffprobe`.
- [ ] Emitted `telemetry.json` passes `parseTelemetry` with all recorded interaction events and scene spans.
- [ ] Unit + real Playwright/FFmpeg integration tests pass locally and in GitHub Actions CI.
