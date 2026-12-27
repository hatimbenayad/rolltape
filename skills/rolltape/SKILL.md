---
name: rolltape
description: Open-source Screen Studio for coding agents — turn any live localhost web app into a 60fps product demo video or README GIF with smooth Bezier cursor choreography, spring-physics auto-zoom, macOS window framing, procedural click/keystroke/whoosh SFX, captions, and MCP visual frame inspection.
---

# rolltape — Screen Studio for Coding Agents

Use `rolltape` whenever you finish building or polishing a web UI on `localhost` and want to autonomously shoot, visually verify, and attach a crisp 60fps product demo video (MP4) or README GIF — with zero paid API keys required.

## When to Trigger

- After shipping a frontend feature, UI refactor, or bug fix on `localhost` to generate a visual PR walkthrough.
- When asked to record a product demo, launch clip (`16:9`, `1:1`, `9:16`), or README hero GIF (`gif`).
- When turning an interactive app flow into a repeatable, version-controlled `rolltape.plan.json` demo script.

## Prerequisites Check

```bash
npx rolltape doctor --json
```

Ensures Node.js `>= 22`, Playwright Chromium (`npx playwright install chromium`), and FFmpeg are ready.

## Quick CLI Workflows

### One-Command Zero-Config Demo
```bash
# Discover -> record (2x Retina) -> composite (60fps 16:9 MP4 + procedural SFX)
npx rolltape http://localhost:3000

# README-ready 2-pass palette GIF with aurora mesh backdrop
npx rolltape http://localhost:3000 --preset gif --theme aurora --out demo.gif

# Machine-readable JSON output for autonomous agents & CI (zero ANSI noise on stdout)
npx rolltape http://localhost:3000 --preset 16:9 --theme studio-dark --audio sfx --json
```

### Editable Storyboard Pipeline
```bash
# 1. Inspect DOM & generate editable rolltape.plan.json (zero API keys by default; --ai optional)
npx rolltape plan http://localhost:3000 --out rolltape.plan.json

# 2. Record 2x Retina CFR 60fps raw.mp4 + synchronized telemetry.json
npx rolltape record --plan rolltape.plan.json --out .rolltape/session

# 3. Composite with spring auto-zoom, Bezier cursor, macOS chrome, captions & SFX
npx rolltape render --session .rolltape/session --preset 16:9 --theme studio-dark --out demo.mp4
```

### Supported Options
- **Presets (`--preset`):** `16:9` (1920x1080@60fps), `1:1` (1080x1080@60fps), `9:16` (1080x1920@60fps), `gif` (960x540@20fps 2-pass palette).
- **Themes (`--theme`):** `studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`, `apple-clean`, `pastel-aurora`, `violet-glow`.
- **Window Frames (`--window-frame`):** `macos-dark`, `macos-light`, `minimal`, `none`.
- **Audio (`--audio`):** `sfx` (default procedural click/key/whoosh WAV), `off`, `tts` (pluggable `--tts-provider silent|kokoro|edge-tts`).
- **Overlays:** `--captions` / `--no-captions`, `--keystrokes` / `--no-keystrokes`, `--window-url <label>`.

### Exit Codes
- `0`: Success
- `1`: Pipeline execution error (e.g., selector missing during recording step)
- `2`: Invalid CLI arguments, URL, preset/theme, or Zod schema validation error
- `3`: Runtime environment error (unreachable URL, missing Chromium/FFmpeg, render failure)

## Autonomous MCP Workflow (`rolltape mcp`)

When connected via MCP (`stdio`), follow this **5-step visual self-QA loop**:

1. **`discover_app`** — Inspect `http://localhost:3000` to see accessible selectors, labels, and salience scores.
2. **`plan_demo`** — Generate `rolltape.plan.json` (and refine steps/captions if you want to highlight a specific feature).
3. **`record_flow`** — Run the storyboard in 2x Retina headless Chromium (OS cursor hidden) -> `raw.mp4` + `telemetry.json`.
4. **`render_video`** — Composite the final `16:9` / `1:1` / `9:16` MP4 or `gif` with your chosen theme and audio mode.
5. **`inspect_frame`** — Extract/render a PNG frame at a key click timestamp or `sceneIndex` and visually verify cursor alignment, spring zoom framing, and caption legibility before presenting the final video.

### MCP Server Setup

#### Claude Code
```bash
claude mcp add rolltape -- npx -y rolltape mcp
```

#### Cursor (`.cursor/mcp.json`) & Antigravity (`mcp_config.json`)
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

#### OpenAI Codex (`~/.codex/config.toml`)
```toml
[mcp_servers.rolltape]
command = "npx"
args = ["-y", "rolltape", "mcp"]
```

## Storyboard Actions (`rolltape.plan.json`)

Each scene's `steps` array supports 7 validated actions:
- `click`: `{ "action": "click", "selector": "[data-testid='new-task']", "zoom": 1.65, "settleMs": 400 }`
- `type`: `{ "action": "type", "selector": "input[name='title']", "text": "Ship 60fps demo", "delayMs": 45, "zoom": 1.7 }`
- `hover`: `{ "action": "hover", "selector": ".card", "durationMs": 450 }`
- `scroll`: `{ "action": "scroll", "deltaY": 420, "smooth": true }`
- `press`: `{ "action": "press", "key": "k", "modifiers": ["Meta"] }`
- `wait`: `{ "action": "wait", "ms": 700 }`
- `navigate`: `{ "action": "navigate", "url": "/analytics" }`
