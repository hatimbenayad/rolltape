# Implementation Plan: U11 — Demo Fixture & E2E Regression Suite

## File Map
- `fixtures/demo-app/index.html` — Self-contained interactive PulseBoard workspace web app.
- `fixtures/demo-app/server.ts` — Ephemeral `127.0.0.1` HTTP server helper (`startDemoAppServer`).
- `test/e2e.test.ts` — End-to-end pipeline regression suite asserting MP4 (`ffprobe`), `GIF89a`, audio stream, and zoomed still inspection.
