# Changelog

All notable changes to `rolltape` are documented in this file.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [0.3.0] — 2026-12-27

**Motion Graphics Engine, Native Kokoro-82M Voiceover & GitHub Action** — turns any web app into a high-energy, voice-narrated SaaS launch trailer with floating animated micro-components, rolling stat counters, interactive cursor toggles/CTAs, and aggressive 3D macro sweeps.

### Added
- **Motion Graphics & Micro-Component Engine (`#86`, `#87`, `#88`):**
  - Floating spring-bouncing, parallax-drifting `overlays` (`pill`, `badge`, `notification`, `toggle`, `sparkle`) attachable to any scene (`FloatingOverlays.tsx`) and auto-extracted from page headings/CTAs in `--style launch`.
  - New high-energy motion scene kinds: `stat` (Apple-keynote rolling number counter + tilted popping badge in `StatCountScene.tsx`), `toggle-hero` (live cursor switch flip with glow, ripple & sparkle burst), and `cta-click` (tilted 3D CTA pill click in `InteractiveHeroScene.tsx`).
  - Aggressive `macro-card` (frameless tight macro component crop) and `tilted-bleed` (edge-bleeding 3D dolly glide) recording layouts with continuous 3D camera drift and synchronized `interactionImpulses` click/pop SFX.
  - Cookie-consent banner filter (`Opt out`, `Privacy settings`, `Accept`, etc.) and external-URL app title detection in `src/discover/salience.ts`.
- **Native `kokoro-js` Local Voiceover (`#82`):** Optional `kokoro-js` ONNX runtime (`Kokoro-82M-v1.0-ONNX`, `q8` CPU, cached in-process, zero Python required), `--voice` / `--voice-speed` CLI & MCP flags, and voice-driven scene pacing with `-10dB` BGM ducking.
- **Reusable GitHub Action, Curated Profiles & CLI `inspect` (`#78`, `#79`, `#80`):** Composite `action.yml` + `docs/github-action.md`, `--profile product-hunt | x-launch | readme-gif | mobile-reel`, and `rolltape inspect` terminal visual QA subcommand.

### Fixed
- **Zero-Overlap Voiceover & Slow-Mo Recording Sync (`#90`):** Expanded recording scene durations cleanly when spoken narration exceeds clip length, passed proportional `playbackRate` to `<OffthreadVideo>` so cursor/zoom/spotlight stay 100% pixel-locked, and enforced a hard non-overlap voice cursor invariant (`>= 220ms` breath gap) across all scenes.

## [0.2.0] — 2026-12-27

**Launch Video Engine (`--style launch`)** — 20 atomic PRs (`#53`–`#72`) transforming `rolltape` from a Screen Studio recorder into a full SaaS product launch trailer & vertical `9:16` reel generator.

### Added
- **Launch Schemas & Planning (`#53`, `#54`, `#55`, `#56`, `#57`):** Multi-kind scene schemas (`title`, `recording`, `outro`), editorial layouts (`center`, `split-left`, `split-right`, `headline-top`), directional transitions (`whip-left`, `whip-up`, `blur-zoom`, `fade`), kinetic title animations (`caret-type`, `blur-reveal`, `pop`), macro zoom up to `3.2x`, focus spotlight flags, and automatic Launch Mode hook/outro storyboarding with snappy `PACING_PROFILES`.
- **3D Camera, Spotlight & Transition Physics (`#58`, `#59`, `#60`, `#61`):** Pure deterministic 3D perspective camera rig (`src/motion/camera3d.ts`), SVG spotlight timeline solver (`src/motion/spotlight-engine.ts`), directional whip-pan & blur-zoom physics (`src/motion/transitions.ts`), and unified multi-kind launch timeline orchestrator (`src/motion/timeline.ts`).
- **Studio Launch Compositor (`#62`, `#63`, `#64`, `#65`, `#66`):** 3 bright launch themes (`apple-clean`, `pastel-aurora`, `violet-glow`) + seek-safe living backdrops (`AnimatedBackdrop.tsx`), kinetic typography interstitials (`KineticTitleScene.tsx`), 3D perspective `WindowFrame` with diagonal specular glass sheen + brushed-titanium `iphone-dark`/`iphone-light` frames with Dynamic Island, SVG `evenodd` focus spotlight + glowing accent rim (`FocusSpotlight.tsx`), corner brand watermark (`BrandWatermark.tsx`), split/headline-top editorial copy overlays (`SceneCopyOverlay.tsx`), `<Sequence>` + `startFrom` frame-locked video alignment, and directional whip-blur stage envelopes.
- **Launch Audio Engine (`#67`, `#68`):** Zero-asset procedural transition whip-whoosh & Apple-style marimba/glass title-pop SFX (`src/audio/sfx-synth.ts`), plus `--bgm auto` deterministic ambient synth-pulse chord bed and `--bgm file` FFmpeg seamless looping (`src/audio/bgm.ts`) with 350ms/650ms fades and smooth `-5dB` SFX / `-10dB` TTS auto-ducking.
- **CLI, MCP, Skill & Self-Recorded Showcase (`#69`, `#70`, `#71`, `#72`):** Zero-config `rolltape <url> --style launch` CLI flags (`--pacing`, `--brand`, `--bgm`, `--camera-3d`, `--spotlight`, `--viewport`), upgraded MCP tools (`plan_demo`, `render_video`, `inspect_frame` returning `sceneKind`, `sceneLayout`, `camera3d`, `spotlightActive`), updated portable `SKILL.md` v0.2 recipes & parity tests, `test/launch-e2e.test.ts`, and refreshed Launch Mode self-recorded hero GIF & `README.md`.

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
