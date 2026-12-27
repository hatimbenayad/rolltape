# Implementation Plan: U32 — Launch Showcase E2E & Hero Trailer

## File Map
- `test/launch-e2e.test.ts` — Full E2E launch regression on bundled PulseBoard fixture (`16:9` MP4 with `--bgm auto`, hook still, 3D spotlight still, `9:16` `iphone-dark` still).
- `scripts/generate-hero-demo.ts` — Upgrade self-recording hero generator to `--style launch` (`apple-clean`, `macos-light`, `camera3d`, `spotlight`, `brand: { name: "PulseBoard", badge: "v0.2" }`, `bgm: { mode: "auto" }`).
- `assets/hero-demo.gif` & `assets/hero-preview.png` — Regenerated self-recorded Launch Mode showcase assets.
- `README.md` & `llms.txt` — Updated for `v0.2.0` Launch Video Engine.
