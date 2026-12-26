# rolltape

**Open-source Screen Studio for coding agents — turn any live `localhost` web app into a 60fps product demo video or README GIF in one command.**

[![CI](https://github.com/hatimbenayad/rolltape/actions/workflows/ci.yml/badge.svg?branch=develop)](https://github.com/hatimbenayad/rolltape/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-6366f1.svg)](LICENSE)
[![Node >= 22](https://img.shields.io/badge/node-%3E%3D22-38bdf8.svg)](https://nodejs.org)
[![MCP Ready](https://img.shields.io/badge/MCP-stdio%20ready-10b981.svg)](docs/agent-integrations.md)

![rolltape self-recorded hero demo](assets/hero-demo.gif)

*Self-recorded end-to-end by `rolltape` itself on the bundled [PulseBoard fixture](fixtures/demo-app/index.html) — zero manual keyframes, zero paid API keys.*

---

## Quickstart (One Command)

Prerequisites: **Node.js >= 22**, **Playwright Chromium** (`npx playwright install chromium`), and **FFmpeg** on `PATH`.

```bash
# 1. Verify local prerequisites
npx rolltape doctor

# 2. Point rolltape at any running localhost app -> 60fps 16:9 MP4 with procedural SFX
npx rolltape http://localhost:3000

# 3. Export a crisp 2-pass palette README GIF with the aurora backdrop
npx rolltape http://localhost:3000 --preset gif --theme aurora --out demo.gif
```

Want full control over every click, caption, and zoom level? Split the pipeline into editable stages:

```bash
npx rolltape plan http://localhost:3000 --out rolltape.plan.json
npx rolltape record --plan rolltape.plan.json --out .rolltape/session
npx rolltape render --session .rolltape/session --preset 16:9 --theme studio-dark --out demo.mp4
```

---

## Why `rolltape`?

- **Synthetic Human Cursor Choreography:** Hides the native OS cursor and synthesizes smooth cubic Bézier trajectories with Fitts'-law timing, natural wrist-arc curvature, velocity micro-tilt, click depression, and radial ripple rings.
- **Spring-Physics Auto-Zoom & Pan:** Critically tuned 2nd-order spring camera smoothly zooms (`1.3x–2.0x`) onto active clicks and inputs with strict viewport-edge clamping (never exposes dead margins) and merges rapid interaction bursts cleanly.
- **Screen Studio Framing:** Crisp `macos-dark`, `macos-light`, `minimal`, or `none` window chrome over 5 curated gradient/mesh studio backdrops (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`), keystroke pill HUD (`⌘ K`, live typing preview), and animated lower-third captions.
- **Zero-Asset Procedural Audio + Optional Local TTS:** Synthesizes tactile mouse clicks (with subtle cursor-tracked stereo imaging), organic mechanical keystrokes, and airy zoom whooshes in pure TypeScript PCM/WAV — zero binary blobs, plus pluggable optional `kokoro` / `edge-tts` voiceover with automatic `-6dB` SFX ducking.
- **Zero-API-Key Deterministic Planner:** Discovers visible interactive elements, excludes destructive controls (`delete`, `logout`, `reset`), and writes a Zod-validated `rolltape.plan.json` offline. Opt-in `--ai` refinement supports OpenAI, Anthropic, and Gemini keys with automatic deterministic fallback.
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
| `plan_demo` | Generates and validates an editable `rolltape.plan.json` storyboard. |
| `record_flow` | Executes a plan in 2x Retina headless Chromium -> CFR 60fps `raw.mp4` + `telemetry.json`. |
| `render_video` | Composites a session into 60fps MP4 (`16:9`, `1:1`, `9:16`) or 2-pass palette `gif`. |
| `inspect_frame` | Renders or extracts a PNG frame at any timestamp/`sceneIndex` as an MCP `image/png` block for visual self-QA. |

---

## Architecture

```mermaid
flowchart LR
    App["Localhost Web App"] --> Discover["src/discover\nPlaywright DOM Inspector\n& Storyboarder"]
    Discover --> Plan["rolltape.plan.json\n(Zod v1.0)"]
    Plan --> Record["src/record\n2x Retina Playwright\n+ FFmpeg 60fps CFR"]
    Record --> Raw["raw.mp4 + telemetry.json"]
    Raw --> Motion["src/motion\nPure Bezier Cursor\n& Spring Auto-Zoom"]
    Raw --> Audio["src/audio\nProcedural SFX WAV\n+ Optional Local TTS"]
    Motion --> Studio["src/studio\nRemotion Compositor\n(macOS Frame, HUD, Captions)"]
    Audio --> Studio
    Raw --> Studio
    Studio --> Out["60fps MP4 (16:9 / 1:1 / 9:16)\nor 2-Pass Palette GIF"]
```

---

## CLI Reference

| Flag | Values / Default | Description |
| :--- | :--- | :--- |
| `--preset` | `16:9` (default), `1:1`, `9:16`, `gif` | Output aspect ratio & format (`1920x1080`, `1080x1080`, `1080x1920`, `960x540` GIF) |
| `--theme` | `studio-dark` (default), `aurora`, `sunset`, `slate`, `minimal-light` | Curated gradient/mesh studio backdrop |
| `--window-frame` | `macos-dark` (default), `macos-light`, `minimal`, `none` | Window bezel chrome |
| `--audio` | `sfx` (default), `off`, `tts` | Procedural SFX, silent, or SFX + local TTS narration |
| `--tts-provider` | `silent` (default), `kokoro`, `edge-tts` | Pluggable local TTS provider when `--audio tts` |
| `--captions` / `--no-captions` | Enabled by default | Animated lower-third scene captions |
| `--keystrokes` / `--no-keystrokes` | Enabled by default | Floating keystroke / shortcut pill HUD |
| `--plan <path>` | Optional | Record a hand-edited or versioned `rolltape.plan.json` |
| `--ai` | Disabled by default | Opt-in LLM storyboard refinement (`OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GEMINI_API_KEY`) |
| `--json` | Disabled by default | Emit a single pure JSON payload to `stdout` (zero ANSI noise) |

**Exit Codes:** `0` success • `1` pipeline step error • `2` invalid args/schema • `3` runtime/browser/FFmpeg error.

---

## Roadmap

- **v0.1.0 (Current):** Core pipeline (`discover`, `plan`, `record`, `motion`, `studio`, `audio`), zero-config CLI, stdio MCP server (`inspect_frame`), portable `SKILL.md`, and bundled PulseBoard E2E suite.
- **v0.2.0:** Interactive web storyboard previewer (`rolltape studio`), multi-window split-screen comparisons, and webcam/avatar PiP overlay.
- **v0.3.0:** GitHub Action (`rolltape-action`) for automated PR demo video comments on every frontend pull request.

---

## Contributing & Security

- Specs & Architecture: [`specs/`](specs/) (`constitution.md`, `product-spec.md`, `architecture.md`, `units-of-work.md`)
- Agent Integration Guides: [`docs/agent-integrations.md`](docs/agent-integrations.md)
- LLM Index: [`llms.txt`](llms.txt)
- Contributing: [`CONTRIBUTING.md`](CONTRIBUTING.md)
- Security Policy: [`SECURITY.md`](SECURITY.md)

MIT © 2026 [Hatim Ben ayad](https://github.com/hatimbenayad)
