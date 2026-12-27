# `rolltape` Product Specification

> User journeys, CLI UX, MCP tool contracts, Agent Skill contract, and Non-Functional Requirements.

---

## 1. Problem Statement & Personas

Developers and coding agents ship web features in minutes, yet recording a polished product demo still requires manually clicking through `localhost`, re-recording mistakes, and hand-editing zoom keyframes in proprietary desktop apps.

### Target Personas
1. **Autonomous Coding Agents (Claude Code, Cursor, Codex, Antigravity):** Finished implementing a UI feature on `localhost:3000` and need to autonomously shoot, visually inspect, and attach a crisp demo video/GIF to a PR or chat response.
2. **Solo Indie Builders & OSS Maintainers:** Want a zero-config terminal command (`npx rolltape http://localhost:3000`) to generate a launch tweet video (`16:9` / `1:1`), TikTok/Reels vertical clip (`9:16`), or README hero GIF in under a minute.
3. **Engineering Teams / CI Workflows:** Want deterministic, scriptable `rolltape.plan.json` demo flows checked into git so release demos stay fresh automatically.

---

## 2. Core User Journeys

### Journey A — Zero-Config One-Command Demo
```bash
npx rolltape http://localhost:3000
```
1. Verifies target URL is reachable and inspects visible interactive UI elements + optional local `README.md`/`package.json`.
2. Generates a deterministic multi-scene storyboard (`.rolltape/rolltape.plan.json`).
3. Records the storyboard in headless 2x Retina Chromium with OS cursor hidden, outputting a normalized 60fps raw capture and `telemetry.json`.
4. Computes Bézier cursor paths and spring-physics auto-zoom trajectories, synthesizes procedural click/keypress/whoosh SFX, and renders a 60fps `16:9` MP4 (`rolltape-demo.mp4`).
5. Prints output path, duration, resolution, FPS, and file size (or structured JSON with `--json`).

### Journey B — Editable Storyboard Pipeline
```bash
rolltape plan http://localhost:3000 --out rolltape.plan.json
# User or agent edits scenes, selectors, zoom levels, or captions
rolltape record --plan rolltape.plan.json --out .rolltape/session
rolltape render --session .rolltape/session --preset gif --theme aurora --out demo.gif
```

### Journey C — Autonomous Coding Agent via MCP + Visual Self-QA
1. Agent calls `discover_app({ url: "http://localhost:3000" })` to inspect routes and interactive elements.
2. Agent calls `plan_demo({ url: "http://localhost:3000", goal: "Showcase creating a task and filtering by priority" })` and optionally tweaks the returned `rolltape.plan.json`.
3. Agent calls `record_flow({ planPath })` to capture raw video + `telemetry.json`.
4. Agent calls `render_video({ sessionDir, preset: "16:9", theme: "studio-dark", audio: "sfx" })`.
5. Agent calls `inspect_frame({ videoPath, timestampMs: 2500 })` (or `sceneIndex: 1`) to visually verify the rendered framing, zoom, cursor, and captions before presenting the video to the user.

---

## 3. CLI UX Contract

### 3.1 Commands

| Command | Purpose |
| :--- | :--- |
| `rolltape <url>` | Default end-to-end pipeline: `plan -> record -> render`. |
| `rolltape plan <url>` | Discover app & write editable `rolltape.plan.json`. |
| `rolltape record` | Execute a `rolltape.plan.json` in 2x Retina Chromium & emit raw capture + `telemetry.json`. |
| `rolltape render` | Render a recorded session into 60fps MP4 or palette-optimized GIF. |
| `rolltape mcp` | Start stdio MCP server for coding agents. |
| `rolltape doctor` | Check Node version, Playwright Chromium binary, and FFmpeg availability. |

### 3.2 Key Flags

| Flag | Values / Default | Scope |
| :--- | :--- | :--- |
| `--preset <preset>` | `16:9` (default), `1:1`, `9:16`, `gif` | default, `render` |
| `--theme <theme>` | `studio-dark` (default), `aurora`, `sunset`, `slate`, `minimal-light` | default, `render` |
| `--audio <mode>` | `sfx` (default), `off`, `tts` | default, `render` |
| `--tts-provider <name>` | `silent` (default), `kokoro`, `edge-tts` | default, `render` |
| `--captions / --no-captions` | enabled by default when scenes have captions | default, `render` |
| `--keystrokes / --no-keystrokes` | enabled by default (shows keystroke pill HUD) | default, `render` |
| `--window-frame <style>` | `macos-dark` (default), `macos-light`, `minimal`, `none` | default, `render` |
| `--plan <path>` | Use existing `rolltape.plan.json` instead of auto-planning | default, `record` |
| `--ai` | Opt-in LLM storyboard refinement (requires env API key) | default, `plan` |
| `--out <path>` | Output file path (`rolltape-demo.mp4` or `.gif`) or plan path | all |
| `--work-dir <path>` | Session artifact directory (default `.rolltape/<timestamp>`) | default, `record` |
| `--json` | Emit single machine-readable JSON object to `stdout` (zero ANSI noise) | all |

### 3.3 Exit Codes
- `0`: Success.
- `1`: Pipeline execution error (e.g., selector timeout during recording, empty capture).
- `2`: Invalid CLI arguments, URL, or Zod schema validation error.
- `3`: Runtime environment error (target URL unreachable, Chromium missing, FFmpeg missing, Remotion render failure).

---

## 4. MCP Server Contract (`rolltape mcp`)

Transport: `stdio` via `@modelcontextprotocol/sdk`. Strictly zero non-protocol writes to `stdout`.

| Tool Name | Key Inputs | Structured Output |
| :--- | :--- | :--- |
| `discover_app` | `url`, `projectDir?`, `maxElements?` | Page title, metadata, landmarks, interactive elements with stable selectors & salience scores. |
| `plan_demo` | `url`, `outPath?`, `projectDir?`, `maxDurationSec?`, `useAi?` | Validated `RollTapePlan` JSON + written file path. |
| `record_flow` | `planPath` (or inline `plan`), `workDir?` | `sessionDir`, `rawVideoPath`, `telemetryPath`, `durationMs`, event counts. |
| `render_video` | `sessionDir`, `outPath?`, `preset?`, `theme?`, `audio?`, `captions?`, `keystrokes?` | `outputPath`, `width`, `height`, `fps`, `durationMs`, `fileSizeBytes`, `audioMode`. |
| `inspect_frame` | `videoPath` (or `sessionDir`), `timestampMs?` or `sceneIndex?` | Base64 PNG image content + frame metadata (`timestampMs`, `width`, `height`, `cameraScale`, `cursorPos`). |

---

## 5. Portable Agent Skill Contract

- Published in-repo at `skills/rolltape/SKILL.md` AND mirrored at repo root `SKILL.md` (and bundled in npm `files`).
- Contains valid YAML frontmatter (`name: rolltape`, concise trigger description), CLI quickstart, MCP setup snippets (Claude Code, Cursor, Codex, Antigravity), storyboard editing tips, and the `render_video -> inspect_frame` self-verification loop.

---

## 6. Non-Functional Requirements (NFRs)

1. **Speed:** A typical 10–15 second demo of a local app completes full `plan -> record -> render` (16:9 60fps MP4) in under 60 seconds on a standard developer laptop CPU; README GIF export completes in under 15 seconds post-render.
2. **Determinism:** Running the motion solver twice on the same `telemetry.json` produces identical per-frame camera/cursor state.
3. **Cross-Platform:** Full support for Windows, macOS, and Linux (Node 22+, Playwright Chromium, FFmpeg). All file paths handled via `node:path` and POSIX-normalized inside Remotion/JSON where required.
4. **Safety & Privacy:** `rolltape` never phones home, never uploads screenshots or video to any cloud service, and by default warns/requires explicit opt-in (`--allow-remote`) or stays focused on `localhost`/`127.0.0.1` safe usage while allowing any valid `http://` or `https://` URL explicitly passed by the user.
5. **Output Quality Guarantees:**
   - `16:9`: `1920x1080`, `60fps`, H.264 (`yuv420p`) MP4, AAC 48kHz stereo when audio enabled.
   - `1:1`: `1080x1080`, `60fps`, H.264 MP4.
   - `9:16`: `1080x1920`, `60fps`, H.264 MP4.
   - `gif`: `960px` wide (configurable), `20–24fps`, 2-pass FFmpeg `palettegen`/`paletteuse` with Floyd-Steinberg dithering for crisp UI text and small GitHub README file size (`< 8 MB` target for 12s clip).


---

## 7. `v0.2.0` Extension — Launch Video Engine (`--style launch`)

While `--style studio` (default) delivers clean Screen Studio walkthroughs for PRs and docs, `--style launch` elevates any live `localhost` app into a fast-paced, agency-grade SaaS launch trailer with zero manual keyframes.

### 7.1 Launch Mode CLI & MCP Controls
| Flag / Parameter | Values / Default | Purpose |
| :--- | :--- | :--- |
| `--style <style>` | `studio` (default), `launch` | Switches between classic Screen Studio framing and kinetic launch choreography (hook/beat/outro cards + 3D camera + transitions). |
| `--pacing <pacing>` | `demo` (default), `launch` | `launch` accelerates springs (`stiffness: 210, damping: 24`), cursor travel (`180–420ms`), and step settle cadence (1.5–2.5s cuts). |
| `--theme <theme>` | Adds `apple-clean`, `pastel-aurora`, `violet-glow` | Bright airy Apple/Linear/Framer-inspired living backdrops alongside dark studio themes. |
| `--window-frame <frame>` | Adds `iphone-dark`, `iphone-light` | Titanium iPhone bezel with Dynamic Island for `9:16` vertical social reels. |
| `--camera-3d / --no-camera-3d` | Enabled automatically in `launch` style | Spring-driven CSS 3D perspective sweeps, click micro-tilts, and glass bezel light-sheen. |
| `--spotlight / --no-spotlight` | Enabled automatically in `launch` style | Soft dimmed vignette + glowing accent rim focusing attention on active macro-zoom targets (`up to 3.2x`). |
| `--brand <name>` | Optional | Subtle corner brand watermark badge matching theme contrast. |
| `--bgm <mode\|path>` | `off` (default), `auto`, or `<path.mp3\|.wav>` | Optional background music bed (`auto` = zero-asset procedural ambient pulse) with smooth fades & auto-ducking. |
| `--viewport <WxH>` | `1440x900` default (optional `1920x1080`) | Higher logical capture resolution for ultra-crisp macro zoom (`2.4x–3.0x`). |
