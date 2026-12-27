# Changelog

All notable changes to `rolltape` are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [0.1.0] — 2026-12-27

Initial public open-source release of **`rolltape`** — Screen Studio for coding agents.

### Added
- **Inception SDD Specifications & Governance (`#14`):** Engineering constitution, product specification, system architecture & data contracts, 12-unit DAG, Bolt delivery plan, and GitHub Actions CI.
- **TypeScript ESM Foundation & Strict Zod Contracts (`#15`, `#16`):** Single modular ESM package (`Node >= 22`), strict `RollTapePlanSchema` (`rolltape.plan.json`), `RollTapeTelemetrySchema` (`telemetry.json`), and `RenderConfigSchema`.
- **Zero-Config App Discovery & Storyboard Generator (`#17`):** Headless Playwright DOM inspector with resilient selector ranking, destructive-control exclusion, offline deterministic storyboarder, and opt-in `--ai` LLM refinement (OpenAI, Anthropic, Gemini) with automatic fallback.
- **2x Retina Playwright Recorder & Action Telemetry Engine (`#18`):** Native OS cursor hiding across navigations, zero-blank pre-roll clock anchoring, FFmpeg CFR 60fps H.264 normalization, and monotonic millisecond action telemetry.
- **Screen Studio Motion Physics Engine (`#19`):** Pure deterministic 60fps cubic Bézier cursor trajectories (Fitts'-law timing, natural wrist arcs, click compression & radial ripples) and sub-stepped spring-physics auto-zoom/pan with strict viewport-edge clamping.
- **Remotion Studio Compositor (`#20`):** macOS dark/light/minimal/none window chrome, 5 curated studio mesh themes (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`), keystroke pill HUD, animated captions, `16:9` / `1:1` / `9:16` 60fps MP4 rendering, 2-pass palette README `gif` export, and single-frame `renderStudioStill`.
- **Zero-Asset Procedural Audio & Pluggable TTS (`#25`):** 48kHz stereo PCM/WAV tactile click (cursor-panned stereo), organic keystroke, and zoom-whoosh synthesis plus pluggable optional local TTS (`silent`, `kokoro`, `edge-tts`) with `-6dB` SFX ducking.
- **Zero-Config CLI & Orchestrator (`#26`):** One-command `npx rolltape <url>`, `plan`/`record`/`render`/`doctor`/`mcp` subcommands, pure `--json` stdout mode, and strict `0/1/2/3` exit codes.
- **Stdio MCP Server (`#27`):** `@modelcontextprotocol/sdk` server (`rolltape mcp`) exposing `discover_app`, `plan_demo`, `record_flow`, `render_video`, and `inspect_frame` (native MCP `image/png` visual QA).
- **Portable Agent Skill & Integration Guides (`#28`):** `skills/rolltape/SKILL.md`, mirrored root `SKILL.md`, and setup docs for Claude Code, Cursor, Codex, and Antigravity.
- **Bundled PulseBoard Fixture & E2E Suite (`#29`):** Self-contained offline demo web app and full end-to-end pipeline regression suite (`ffprobe` + `GIF89a` + PNG still verification).
- **Launch Polish & Self-Recorded Hero Demo (`#30`):** Self-recorded `assets/hero-demo.gif` & `assets/hero-preview.png`, launch `README.md`, `llms.txt`, `SECURITY.md`, `CONTRIBUTING.md`, GitHub Issue/PR templates, and `.github/workflows/release.yml`.

### Fixed
- **Playwright Browser Evaluation (`#22`):** Eliminated esbuild `__name` helper leaks in browser-evaluated scripts (`page.evaluate`, `addInitScript`) and disabled `keepNames` in `tsup.config.ts`.
- **Pixel-Locked Recording Frame (`#24`):** Clamped Playwright `recordVideo.size` to viewport bounds to eliminate gray right/bottom padding and guarantee pixel-exact cursor & spring-zoom alignment.
