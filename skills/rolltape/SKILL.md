---
name: rolltape
description: Open-source Screen Studio & SaaS Launch Video Engine for coding agents — turn any live localhost web app into a 60fps product demo or launch trailer (16:9, 1:1, 9:16 iPhone reel, or README GIF) with kinetic titles, 3D perspective camera, focus spotlight, smooth Bezier cursor, spring auto-zoom, procedural SFX + BGM ducking, and MCP visual frame inspection.
---

# rolltape — Screen Studio & Launch Video Engine for Coding Agents

Use `rolltape` whenever you finish building or polishing a web UI on `localhost` and want to autonomously shoot, visually verify, and attach a crisp 60fps product demo video, SaaS launch trailer (`--style launch`), vertical `9:16` iPhone reel, or README GIF — with zero paid API keys required.

## When to Trigger

- After shipping a frontend feature, UI refactor, or bug fix on `localhost` to generate a visual PR walkthrough.
- When asked to shoot a high-converting SaaS launch trailer (`--style launch`), Product Hunt / X video (`16:9`, `1:1`), mobile reel (`9:16` with `iphone-dark` / `iphone-light`), or README hero GIF (`gif`).
- When turning an interactive app flow into a repeatable, version-controlled `rolltape.plan.json` storyboard.

## Prerequisites Check

```bash
npx rolltape doctor --json
```

Ensures Node.js `>= 22`, Playwright Chromium (`npx playwright install chromium`), and FFmpeg are ready.

## Quick CLI Workflows

### 1. One-Command Launch Trailer (`--style launch`)
```bash
# Auto-generates kinetic hook title + 3D tilted split/headline-top recording + spotlight + outro CTA
npx rolltape http://localhost:3000 --style launch --bgm auto --brand "MyApp" --out launch.mp4

# Vertical 9:16 mobile launch reel in brushed-titanium iPhone 16 Pro chrome (auto 390x844 viewport)
npx rolltape http://localhost:3000 --style launch --preset 9:16 --theme violet-glow --bgm auto --out reel.mp4

# Bright Apple-keynote style with custom background music file and brand badge
npx rolltape http://localhost:3000 --style launch --theme pastel-aurora --brand "MyApp" --brand-badge "v2.0" --bgm ./track.mp3
```

### 2. One-Command Studio Demo (`--style studio`, default)
```bash
# Discover -> record (2x Retina) -> composite (60fps 16:9 MP4 + procedural SFX)
npx rolltape http://localhost:3000

# README-ready 2-pass palette GIF with aurora mesh backdrop
npx rolltape http://localhost:3000 --preset gif --theme aurora --out demo.gif

# Machine-readable JSON output for autonomous agents & CI (zero ANSI noise on stdout)
npx rolltape http://localhost:3000 --style launch --pacing launch --preset 16:9 --theme apple-clean --audio sfx --json
```

### 3. Editable Storyboard Pipeline
```bash
# 1. Inspect DOM & generate editable rolltape.plan.json (zero API keys by default; --ai optional)
npx rolltape plan http://localhost:3000 --style launch --pacing launch --out rolltape.plan.json

# 2. Record 2x Retina CFR 60fps raw.mp4 + synchronized telemetry.json
npx rolltape record --plan rolltape.plan.json --out .rolltape/session

# 3. Composite with 3D perspective camera, focus spotlight, kinetic titles, SFX & BGM ducking
npx rolltape render --session .rolltape/session --style launch --theme apple-clean --bgm auto --out launch.mp4
```

### Supported Options
- **Styles (`--style`):** `studio` (classic Screen Studio demo, default), `launch` (auto hook title + outro CTA + `apple-clean` theme + `macos-light`/`iphone-dark` + 3D perspective camera + focus spotlight + snappy `launch` pacing).
- **Pacing (`--pacing`):** `demo` (relaxed walkthrough), `launch` (tighter waits, faster Fitts cursor, macro `2.4x`–`3.2x` spotlight zooms, directional whip transitions).
- **Presets (`--preset`):** `16:9` (1920x1080@60fps), `1:1` (1080x1080@60fps), `9:16` (1080x1920@60fps), `gif` (960x540@20fps 2-pass palette).
- **Themes (`--theme`):** `studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`, `apple-clean`, `pastel-aurora`, `violet-glow`.
- **Window & Device Frames (`--window-frame`):** `macos-dark`, `macos-light`, `minimal`, `none`, `iphone-dark`, `iphone-light`.
- **3D & Spotlight:** `--camera-3d` / `--no-camera-3d`, `--spotlight` / `--no-spotlight`, `--viewport <WxH>`.
- **Branding:** `--brand <name>`, `--brand-badge <label>`, `--brand-position <top-left|top-right|bottom-left|bottom-right>`.
- **Audio & BGM:** `--audio sfx|off|tts`, `--tts-provider silent|kokoro|edge-tts`, `--bgm off|auto|<path>`, `--bgm-volume <0..1>`.
- **Overlays:** `--captions` / `--no-captions`, `--keystrokes` / `--no-keystrokes`, `--window-url <label>`.

### Exit Codes
- `0`: Success
- `1`: Pipeline execution error (e.g., selector missing during recording step)
- `2`: Invalid CLI arguments, URL, preset/theme, or Zod schema validation error
- `3`: Runtime environment error (unreachable URL, missing Chromium/FFmpeg, render failure)

## Autonomous MCP Launch Video Recipe (`rolltape mcp`)

When connected via MCP (`stdio`), follow this **5-step visual self-QA loop**:

1. **`discover_app`** — Inspect `http://localhost:3000` to see accessible selectors, labels, and salience scores.
2. **`plan_demo`** — Call with `style: "launch"`, `pacing: "launch"` (and `viewport: { width: 390, height: 844 }` for `9:16` mobile reels) to generate `rolltape.plan.json` with a kinetic hook title, split/headline-top recording scenes, and outro CTA.
3. **`record_flow`** — Run the storyboard in 2x Retina headless Chromium (OS cursor hidden) -> `raw.mp4` + `telemetry.json`.
4. **`render_video`** — Composite with `style: "launch"`, `theme: "apple-clean"` (or `"pastel-aurora"` / `"violet-glow"`), `brand: { name: "MyApp" }`, and `bgm: { mode: "auto" }`.
5. **`inspect_frame`** — Render a PNG frame at a key click timestamp or `sceneIndex` (`style: "launch"`) and inspect both the PNG image and returned `sceneKind`, `sceneLayout`, `camera3d`, and `spotlightActive` metadata before delivering the final video.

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

## Storyboard Schema (`rolltape.plan.json`)

Each scene supports `kind` (`recording | title | outro`), `layout` (`center | split-left | split-right | headline-top`), `transition` (`none | whip-left | whip-up | blur-zoom | fade`), and kinetic title fields (`headline`, `accentWord`, `subtitle`, `ctaLabel`, `titleAnimation`: `blur-reveal | caret-type | pop`).

Each recording scene's `steps` array supports 7 validated actions:
- `click`: `{ "action": "click", "selector": "[data-testid='new-task']", "zoom": 2.2, "spotlight": true, "settleMs": 320 }`
- `type`: `{ "action": "type", "selector": "input[name='title']", "text": "Ship 60fps launch video", "delayMs": 26, "zoom": 2.3, "spotlight": true }`
- `hover`: `{ "action": "hover", "selector": ".card", "durationMs": 350 }`
- `scroll`: `{ "action": "scroll", "deltaY": 420, "smooth": true }`
- `press`: `{ "action": "press", "key": "k", "modifiers": ["Meta"] }`
- `wait`: `{ "action": "wait", "ms": 450 }`
- `navigate`: `{ "action": "navigate", "url": "/analytics" }`
