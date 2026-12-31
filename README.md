# rolltape

**Open-source Screen Studio & Launch Video Engine for coding agents — turn any live `localhost` web app into a 60fps product demo or SaaS launch trailer in one command.**

[![CI](https://github.com/hatimbenayad/rolltape/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hatimbenayad/rolltape/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-38bdf8.svg)](https://nodejs.org)
[![MCP Ready](https://img.shields.io/badge/MCP-stdio%20ready-10b981.svg)](docs/agent-integrations.md)

![rolltape self-recorded launch hero demo](assets/hero-demo.gif)

*Self-recorded end-to-end by `rolltape --style launch` on the bundled [PulseBoard fixture](fixtures/demo-app/index.html) — kinetic hook title, 3D perspective window with specular sheen, spring-physics focus spotlight, and outro CTA with zero manual keyframes and zero paid API keys.*

---

## Quickstart (One Command)

Prerequisites: **Node.js >= 22**, **Playwright Chromium** (`npx playwright install chromium`), and **FFmpeg** on `PATH`.

```bash
# 1. Verify local prerequisites
npx rolltape doctor

# 2. Shoot a SaaS Launch Trailer (kinetic hook + 3D perspective + spotlight + auto BGM)
npx rolltape http://localhost:3000 --style launch --bgm auto --brand "MyApp" --out launch.mp4

# 3. Shoot a vertical 9:16 mobile launch reel in titanium iPhone 16 Pro chrome
npx rolltape http://localhost:3000 --style launch --preset 9:16 --theme violet-glow --bgm auto --out reel.mp4

# 4. Export a classic Screen Studio demo or crisp 2-pass palette README GIF
npx rolltape http://localhost:3000 --preset gif --theme aurora --out demo.gif
```

Want full control over every title beat, click, zoom level, and transition? Split the pipeline into editable stages:

```bash
npx rolltape plan http://localhost:3000 --style launch --out rolltape.plan.json
npx rolltape record --plan rolltape.plan.json --out .rolltape/session
npx rolltape render --session .rolltape/session --style launch --bgm auto --out launch.mp4
```

---

## Why `rolltape`?

- **Launch Video Engine (`--style launch`):** Automatically opens with a kinetic typing hook title, alternates editorial `split-left` / `headline-top` layouts with directional `whip-left` / `whip-up` / `blur-zoom` transitions, and closes on a crisp blur-reveal outro CTA card.
- **3D Perspective Camera Rig & Specular Glass Sheen:** Spring-physics `perspective` + `rotateX/Y/Z` tilt reacts smoothly to clicks and scrolls with a subtle diagonal light sheen sweeping across the window glass — while keeping the synthetic cursor 100% pixel-locked.
- **Focus Spotlight & Macro Auto-Zoom (up to `3.2x`):** SVG `evenodd` vignette dims surrounding UI and frames the active control with a glowing accent rim alongside critically tuned spring auto-zoom and strict viewport-edge clamping.
- **Synthetic Human Cursor Choreography:** Hides the native OS cursor and synthesizes smooth cubic Bézier trajectories with Fitts'-law timing, natural wrist-arc curvature, velocity micro-tilt, click depression, and radial ripple rings.
- **8 Living Themes + macOS & iPhone 16 Pro Chrome:** Bright Apple-keynote themes (`apple-clean`, `pastel-aurora`, `violet-glow`) and dark studio palettes (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`) with seek-safe drifting ambient orbs, plus `macos-dark`, `macos-light`, `iphone-dark`, `iphone-light` (with Dynamic Island), `minimal`, and `none` frames.
- **Zero-Asset Procedural SFX + BGM Auto-Ducking:** Synthesizes tactile mouse clicks, organic mechanical keystrokes, zoom whooshes, directional whip-pans, title pops, and an optional deterministic `--bgm auto` ambient chord bed (or `--bgm ./track.mp3` looped via FFmpeg) with smooth fade-in/out and automatic `-5dB` SFX / `-10dB` TTS ducking.
- **Built for Coding Agents:** Ships with a stdio **MCP Server** (`rolltape mcp`) including `inspect_frame` visual self-QA and a portable **`SKILL.md`**.

---

## Coding Agent Setup (MCP + Portable Skill)

### Install the Portable Agent Skill
```bash
npx skills add hatimbenayad/rolltape
```
*(Canonical skill: [`skills/rolltape/SKILL.md`](skills/rolltape/SKILL.md) • Root mirror: [`SKILL.md`](SKILL.md))*

### Connect the MCP Server (`rolltape mcp`)

**Claude Code:**
```bash
claude mcp add rolltape -- npx -y rolltape mcp
```

**Cursor (`.cursor/mcp.json`) & Antigravity (`mcp_config.json`):**
```json
{
  "mcpServers": {
    "rolltape": {
      "command": "npx",
      "args": ["-y", "rolltape", "mcp"]
    }
  }
}
```

**OpenAI Codex (`~/.codex/config.toml`):**
```toml
[mcp_servers.rolltape]
command = "npx"
args = ["-y", "rolltape", "mcp"]
```

### Exposed MCP Tools
| Tool | Purpose |
| :--- | :--- |
| `discover_app` | Inspects a live localhost URL and returns ranked interactive elements & resilient selectors. |
| `plan_demo` | Generates a validated `rolltape.plan.json` (`style: "studio" \| "launch"`, `pacing`, custom `viewport`). |
| `record_flow` | Executes a plan in 2x Retina headless Chromium -> CFR 60fps `raw.mp4` + `telemetry.json`. |
| `render_video` | Composites `16:9` / `1:1` / `9:16` MP4 or `gif` with Launch Mode, 3D camera, spotlight, brand watermark, and BGM ducking. |
| `inspect_frame` | Renders or extracts a PNG frame as an MCP `image/png` block plus `sceneKind`, `sceneLayout`, `camera3d`, and `spotlightActive` metadata. |

---

## Architecture

```mermaid
flowchart LR
    App["Localhost Web App"] --> Discover["src/discover\nPlaywright DOM Inspector\n& Launch Storyboarder"]
    Discover --> Plan["rolltape.plan.json\n(Zod v1.0)"]
    Plan --> Record["src/record\n2x Retina Playwright\n+ FFmpeg 60fps CFR"]
    Record --> Raw["raw.mp4 + telemetry.json"]
    Raw --> Motion["src/motion\nBezier Cursor, Spring Zoom,\n3D Rig, Spotlight & Transitions"]
    Raw --> Audio["src/audio\nProcedural SFX, Whip/Pop,\nBGM Bed & Auto-Ducking"]
    Motion --> Studio["src/studio\nRemotion Compositor\n(Titles, 3D macOS/iPhone, Splits)"]
    Audio --> Studio
    Raw --> Studio
    Studio --> Out["60fps MP4 (16:9 / 1:1 / 9:16)\nor 2-Pass Palette GIF"]
```

---

## CLI Reference

| Flag | Values / Default | Description |
| :--- | :--- | :--- |
| `--style` | `studio` (default), `launch` | Launch Mode auto-enables `pacing: launch`, `apple-clean`, `macos-light`/`iphone-dark`, 3D camera, spotlight & hook/outro titles |
| `--pacing` | `demo`, `launch` | Controls storyboard dwell/settle speed, macro zoom (`up to 3.2x`), and snappy spring curves |
| `--preset` | `16:9` (default), `1:1`, `9:16`, `gif` | Output aspect ratio & format (`1920x1080`, `1080x1080`, `1080x1920`, `960x540` GIF) |
| `--theme` | `studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`, `apple-clean`, `pastel-aurora`, `violet-glow` | Curated living gradient/mesh studio backdrop |
| `--window-frame` | `macos-dark`, `macos-light`, `minimal`, `none`, `iphone-dark`, `iphone-light` | Desktop macOS or brushed-titanium iPhone 16 Pro chrome |
| `--camera-3d` / `--no-camera-3d` | Off in `studio`, On in `launch` | Toggle 3D perspective camera rig & diagonal specular sheen |
| `--spotlight` / `--no-spotlight` | Off in `studio`, On in `launch` | Toggle SVG `evenodd` focus spotlight vignette & accent rim |
| `--brand <name>` | Optional | Corner brand watermark (`--brand-badge`, `--brand-position`) |
| `--bgm <modeOrPath>` | `off` (default), `auto`, `<file>` | Procedural ambient chord bed or looped user MP3/WAV with auto-ducking |
| `--audio` | `sfx` (default), `off`, `tts` | Procedural SFX, silent, or SFX + local TTS (`--tts-provider silent\|kokoro\|edge-tts`) |
| `--viewport <WxH>` | Auto (`390x844` for `9:16` launch) | Custom Playwright recording viewport dimensions |
| `--captions` / `--no-captions` | Enabled by default | Animated lower-third scene captions |
| `--keystrokes` / `--no-keystrokes` | Enabled by default | Floating keystroke / shortcut pill HUD |
| `--plan <path>` | Optional | Record a hand-edited or versioned `rolltape.plan.json` |
| `--ai` | Disabled by default | Opt-in LLM storyboard refinement (`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`) |
| `--json` | Disabled by default | Emit a single pure JSON payload to `stdout` (zero ANSI noise) |

**Exit Codes:** `0` success • `1` pipeline step error • `2` invalid args/schema • `3` runtime/browser/FFmpeg error.

---

## GitHub Action (Auto-Render PR Demos)

Drop `uses: hatimbenayad/rolltape@v0` into any web repo to boot your preview server on Pull Requests, render a fresh 60fps MP4 or README GIF, upload it as an artifact, and post a summary comment:

```yaml
name: PR Demo Video
on: [pull_request]

permissions:
  contents: read
  pull-requests: write

jobs:
  demo:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - run: npm ci && npm run build
      - uses: hatimbenayad/rolltape@v0
        with:
          url: http://localhost:4173
          start-command: npm run preview -- --port 4173
          style: launch
          preset: 16:9
          brand: MyApp
          out: artifacts/pr-demo.mp4
```

---

## Roadmap

- **v0.1.0:** Core Screen Studio pipeline (`discover`, `plan`, `record`, `motion`, `studio`, `audio`), CLI, stdio MCP server (`inspect_frame`), portable `SKILL.md`.
- **v0.2.0:** Launch Video Engine (`--style launch`), kinetic typography hook/outro cards, 3D perspective camera + specular sheen, SVG focus spotlight, split/headline-top layouts, directional whip-blur transitions, 3 bright themes, iPhone 16 Pro `9:16` frames, transition SFX, and BGM auto-ducking.
- **v0.3.0 (Current):** Curated `--profile` presets, `rolltape inspect` visual QA subcommand, native `kokoro-js` local voiceover with voice-driven pacing, motion-graphics scenes & auto-extracted Launch Mode overlays, cookie-banner guard, and reusable GitHub Action (`action.yml`).
- **v0.4.0 (Planned):** Interactive web storyboard previewer (`rolltape studio`).

---

## Contributing & Security

- Specs & Architecture: [`specs/`](specs/) (`constitution.md`, `product-spec.md`, `architecture.md`, `units-of-work.md`)
- Agent Integration Guides: [`docs/agent-integrations.md`](docs/agent-integrations.md)
- LLM Index: [`llms.txt`](llms.txt)
- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Security Policy: [`SECURITY.md`](SECURITY.md)

MIT © 2026 [Hatim Ben ayad](https://github.com/hatimbenayad)
