# `rolltape` System Architecture & Data Contracts

> Modular single-package architecture, pipeline data flow, and strict schemas for `rolltape.plan.json`, `telemetry.json`, and `render-config`.

---

## 1. High-Level Pipeline Architecture

```mermaid
flowchart LR
    Target["Localhost Web App"] --> Discover["1. src/discover\nPlaywright DOM Inspector\n& Storyboarder"]
    RepoCtx["Optional README.md /\npackage.json"] -.-> Discover
    Discover --> Plan["rolltape.plan.json\n(Validated Zod Contract)"]
    Plan --> Record["2. src/record\n2x Retina Playwright\n+ FFmpeg 60fps CFR"]
    Target --> Record
    Record --> RawMedia["raw.mp4 (60fps CFR)\n+ telemetry.json"]
    RawMedia --> Motion["3. src/motion\nPure Bezier Cursor\n& Spring Auto-Zoom"]
    RawMedia --> Audio["4. src/audio\nProcedural SFX WAV\n+ Optional Local TTS"]
    Motion --> Studio["5. src/studio\nRemotion Compositor\n(macOS Frame, HUD, Captions)"]
    Audio --> Studio
    RawMedia --> Studio
    Studio --> Out["60fps MP4 (16:9 / 1:1 / 9:16)\nor 2-Pass Palette GIF"]
```

---

## 2. Single-Package Module Map

`rolltape` uses a single clean TypeScript ESM package with strict internal boundaries:

```text
src/
├── index.ts              # Public programmatic API barrel
├── schema/               # U02: Zod schemas, TS types, JSON Schema export, error formatter
│   ├── plan.ts
│   ├── telemetry.ts
│   ├── render-config.ts
│   └── index.ts
├── discover/             # U03: Playwright DOM extractor, salience ranker, heuristic & optional AI planner
│   ├── dom-inspector.ts
│   ├── salience.ts
│   ├── planner.ts
│   ├── llm-refiner.ts
│   └── index.ts
├── record/               # U04: 2x Retina browser runner, OS cursor hider, telemetry recorder, FFmpeg CFR normalizer
│   ├── browser-runner.ts
│   ├── telemetry-collector.ts
│   ├── media-normalizer.ts
│   └── index.ts
├── motion/               # U05: Pure deterministic 60fps cursor Bezier & spring camera physics (zero React/DOM deps)
│   ├── bezier.ts
│   ├── cursor-engine.ts
│   ├── spring.ts
│   ├── camera-engine.ts
│   ├── timeline.ts
│   └── index.ts
├── studio/               # U06: Remotion React components, themes, macOS bezel, HUD, captions, programmatic bundler/renderer
│   ├── Root.tsx
│   ├── RollTapeComposition.tsx
│   ├── themes.ts
│   ├── presets.ts
│   ├── components/
│   │   ├── WindowFrame.tsx
│   │   ├── SyntheticCursor.tsx
│   │   ├── KeystrokeHud.tsx
│   │   └── CaptionBar.tsx
│   ├── renderer.ts
│   ├── gif-encoder.ts
│   └── index.ts
├── audio/                # U07: Procedural PCM/WAV SFX synthesizer, timeline mixer, pluggable TTS adapters
│   ├── wav-writer.ts
│   ├── sfx-synth.ts
│   ├── mixer.ts
│   ├── tts.ts
│   └── index.ts
├── cli/                  # U08: Commander + Clack CLI, orchestrator, doctor, JSON output formatter
│   ├── index.ts
│   ├── orchestrator.ts
│   ├── doctor.ts
│   └── exit-codes.ts
└── mcp/                  # U09: @modelcontextprotocol/sdk stdio server (5 tools + inspect_frame)
    ├── server.ts
    ├── tools.ts
    └── index.ts
```

**Strict Dependency Rules (DAG across `src/`):**
- `schema` depends on nothing internal (only `zod`).
- `motion` depends ONLY on `schema` (100% pure math, zero Playwright/Remotion/Node-fs dependencies).
- `discover`, `record`, `audio` depend on `schema` (and `audio` may read camera zoom impulses from `motion`).
- `studio` depends on `schema`, `motion`, and `audio`.
- `cli` and `mcp` depend on the pipeline modules and never duplicate business logic.

---

## 3. Data Contract: `rolltape.plan.json`

Validated by `RollTapePlanSchema`:

```jsonc
{
  "version": "1.0",
  "meta": {
    "title": "PulseBoard — Product Demo",
    "url": "http://localhost:3000",
    "generatedAt": "2026-12-26T23:45:00.000Z",
    "planner": "deterministic" // "deterministic" | "ai-refined" | "manual"
  },
  "viewport": {
    "width": 1440,
    "height": 900,
    "deviceScaleFactor": 2
  },
  "scenes": [
    {
      "id": "scene-1-intro",
      "title": "Overview",
      "caption": "Meet PulseBoard — real-time release tracking for fast teams.",
      "narration": "Meet PulseBoard, a fast workspace for release tracking.",
      "camera": {
        "defaultZoom": 1.0,
        "focusZoom": 1.55
      },
      "steps": [
        { "action": "wait", "ms": 800 },
        {
          "action": "click",
          "selector": "[data-testid='new-task-btn']",
          "label": "New Task",
          "zoom": 1.65,
          "settleMs": 450
        },
        {
          "action": "type",
          "selector": "input[name='title']",
          "text": "Ship 60fps demo pipeline",
          "delayMs": 45,
          "zoom": 1.7
        },
        { "action": "press", "key": "Enter", "settleMs": 600 }
      ]
    }
  ]
}
```

### Supported Step Actions
- `click`: `{ action: "click", selector, label?, zoom?, settleMs? }`
- `type`: `{ action: "type", selector, text, delayMs?, clear?, zoom?, settleMs? }`
- `hover`: `{ action: "hover", selector, label?, zoom?, durationMs? }`
- `scroll`: `{ action: "scroll", deltaX?, deltaY, selector?, smooth?, settleMs? }`
- `press`: `{ action: "press", key, modifiers?, settleMs? }`
- `wait`: `{ action: "wait", ms }`
- `navigate`: `{ action: "navigate", url, waitUntil?, settleMs? }`

---

## 4. Data Contract: `telemetry.json`

Validated by `RollTapeTelemetrySchema`. Every timestamp `tMs` is relative to frame 0 (`tMs = 0`) of the normalized 60fps `raw.mp4`.

```jsonc
{
  "version": "1.0",
  "capture": {
    "url": "http://localhost:3000",
    "viewportWidth": 1440,
    "viewportHeight": 900,
    "deviceScaleFactor": 2,
    "fps": 60,
    "durationMs": 12400,
    "rawVideoFile": "raw.mp4",
    "recordingStartEpochMs": 1798325100000
  },
  "scenes": [
    {
      "id": "scene-1-intro",
      "title": "Overview",
      "caption": "Meet PulseBoard — real-time release tracking for fast teams.",
      "narration": "Meet PulseBoard, a fast workspace for release tracking.",
      "startMs": 0,
      "endMs": 6200
    }
  ],
  "events": [
    {
      "type": "scene",
      "tMs": 0,
      "sceneId": "scene-1-intro"
    },
    {
      "type": "click",
      "tMs": 1180,
      "x": 1184,
      "y": 142,
      "button": "left",
      "selector": "[data-testid='new-task-btn']",
      "label": "New Task",
      "targetBox": { "x": 1120, "y": 122, "width": 128, "height": 40 },
      "zoomHint": 1.65
    },
    {
      "type": "key",
      "tMs": 1740,
      "key": "S",
      "display": "S",
      "modifiers": [],
      "isTyping": true
    }
  ]
}
```

### Coordinate System Convention
- All `x`, `y`, and `targetBox` coordinates in `telemetry.json` are in **CSS logical viewport pixels** (`[0..viewportWidth]`, `[0..viewportHeight]`), independent of DPR or output video resolution.
- The motion engine (`src/motion/`) outputs normalized coordinates (`[0..1]`) alongside logical viewport pixels so the Remotion compositor maps identically across `16:9`, `1:1`, `9:16`, and `gif`.

---

## 5. Technical Deep-Dives

### 5.1 Frame-Accurate Sync Between Playwright Video & Telemetry
Playwright's built-in `recordVideo` outputs variable-frame-rate WebM whose container timestamps can drift when seeked by Remotion. To guarantee ±1 frame alignment:
1. Record at `2x` DPR (`recordVideo.size = { width: viewport.width * 2, height: viewport.height * 2 }` capped cleanly at `2880x1800` or `1920x1200` depending on host memory/speed, defaulting to `1440x900` viewport recorded at crisp high-bitrate `1920x1200` or full 2x `2560x1600` configurable).
2. Anchor `tMs = 0` immediately after initial page settle and inject a deterministic 1-frame pre-roll marker or measure exact navigation-to-capture offset.
3. Run FFmpeg to transcode/normalize raw WebM into an intra-friendly, constant-60fps (`-r 60 -vsync cfr -g 15 -pix_fmt yuv420p`) `raw.mp4`. Remotion's `<OffthreadVideo>` seeks CFR H.264 with low GOP (`-g 15`) with exact frame accuracy and high throughput.

### 5.2 Motion Engine Physics (`src/motion/`)
- **Cursor Solver:**
  - Builds waypoints from `click`, `hover`, and `focus`/`type` target centers.
  - Between consecutive targets $P_0 \to P_3$, computes distance $d$ and Fitts'-law travel duration $T = \text{clamp}(220 + 110 \cdot \log_2(1 + d / 48), 240, 720)\text{ ms}$.
  - Places cubic Bézier control points $P_1, P_2$ with a deterministic perpendicular offset proportional to $d$ (subtle organic wrist arc, alternating curvature sign by direction) and evaluates progress via cubic ease-in-out with gentle arrival deceleration.
  - At each `click` timestamp $t_c$, triggers a 180ms cursor scale dip (`1.0 -> 0.82 -> 1.0`) and a 420ms expanding radial ripple ring (`radius 0 -> 28px`, `opacity 0.65 -> 0`).
- **Spring Camera Solver:**
  - Converts telemetry click/focus/typing clusters into camera keyframes (`targetScale`, `targetFocusX`, `targetFocusY`), merging rapid events within a 1400ms window so the camera glides smoothly between nearby controls instead of pumping in and out.
  - Steps a semi-implicit Euler spring (`stiffness = 140`, `damping = 22`, `mass = 1` — fast, tactile, zero harsh overshoot) at fixed 60Hz `dt = 1/60` across all frames `0..totalFrames-1`.
  - Clamps `(focusX, focusY)` every frame against `minX = 0.5 / scale`, `maxX = 1 - 0.5 / scale` (and similarly for `Y`), mathematically guaranteeing the zoomed frame never exposes empty gutter outside the viewport.

### 5.3 Procedural SFX & Pluggable TTS (`src/audio/`)
- Pure TypeScript 48kHz 16-bit stereo PCM synthesizer writes clean RIFF WAV files:
  - **Mouse click:** Short damped high-Q bandpass transient (2.4kHz + 5.2kHz woody/tactile double-impulse, ~18ms).
  - **Keystroke:** Soft low-fatigue mechanical thock with slight deterministic pitch variance (`±6%`) per key so rapid typing sounds organic rather than robotic.
  - **Zoom whoosh:** Subtle pink-noise bandpass sweep (280Hz -> 900Hz -> 320Hz, -22dBFS) triggered when camera scale velocity crosses threshold.
- Optional TTS providers (`silent` default, `kokoro`, `edge-tts`) implement a clean `TtsProvider` interface returning WAV clips per scene, ducked/mixed cleanly with SFX before final mux.

### 5.4 Render Presets

| Preset | Resolution | FPS | Format | Window Padding |
| :--- | :--- | :--- | :--- | :--- |
| `16:9` | `1920x1080` | `60` | MP4 (H.264 + AAC) | Balanced studio canvas |
| `1:1` | `1080x1080` | `60` | MP4 (H.264 + AAC) | Centered square showcase |
| `9:16` | `1080x1920` | `60` | MP4 (H.264 + AAC) | Vertical card + prominent caption zone |
| `gif` | `960x540` | `20` | GIF (2-pass palette) | Compact README-ready loop |


---

## 6. `v0.2.0` Architecture — Launch Video Engine

All `v0.2.0` schema extensions are **100% additive and backward-compatible** with `v1.0` `rolltape.plan.json` and `telemetry.json` files.

### 6.1 Multi-Kind Scene Timeline & `videoTimeMs` Alignment
Launch plans interleave synthetic kinetic cards (`kind: "title"` / `kind: "outro"`) with recorded browser scenes (`kind: "recording"`):
- `src/record/` executes ONLY `"recording"` scenes in Playwright, producing `raw.mp4` + `telemetry.json` (preserving scene metadata for interstitial `"title"` / `"outro"` entries via `plan.scenes` or `telemetry.scenes`).
- `src/motion/timeline.ts` stitches `"title"`, `"recording"`, and `"outro"` scenes into one unified `MotionTimeline`:
  - Each `MotionFrame` carries `sceneKind`, `sceneLayout`, `titleState`, `camera3d`, `spotlight`, `transition`, and `videoTimeMs` (mapping exact source frame offset into `<OffthreadVideo>` so interstitial cards never consume recorded video footage).

### 6.2 Pure 3D Spring Camera Rig (`src/motion/camera3d.ts`)
- Pure TypeScript 2nd-order spring integration over `rotateXDeg`, `rotateYDeg`, `rotateZDeg`, and `sheenPos` (`[0..1]`):
  - Entrance sweep (`entrancePitchDeg`, `entranceYawDeg`) settles smoothly to `0°` over ~900ms.
  - Active clicks/inputs induce subtle proportional tilt (`±clickTiltDeg`) toward the clicked hemisphere (`(normX - 0.5)` and `(0.5 - normY)`).
  - Rendered via CSS `perspective(${perspectivePx}px) rotateX(...) rotateY(...) rotateZ(...)` around the `WindowFrame` container — zero WebGL flake, 100% pixel-locked cursor inside the window!

### 6.3 Focus Spotlight & Directional Whip Transitions
- **Spotlight (`src/motion/spotlight-engine.ts`):** Normalizes active `targetBox` to `[0..1]`, fades opacity smoothly (`180ms` in / `240ms` out), and renders as an SVG even-odd mask inside `WindowFrame` (keeping `targetBox` razor sharp while dimming surrounding UI by `dimOpacity`).
- **Transitions (`src/motion/transitions.ts`):** Evaluates a symmetric 320ms bell-curved blur + spring slide/scale envelope across scene seams (`whip-left`, `whip-up`, `blur-zoom`, `fade`) and emits `TransitionImpulse[]` for `src/audio/` whip-whoosh SFX.

### 6.4 Living Backdrops & Auto-Ducked BGM
- **Living Backdrops (`src/studio/components/AnimatedBackdrop.tsx`):** Deterministic `sin/cos(2π * frame / cycleFrames)` orbital mesh blobs + optional soft vertical light-curtain bars — 100% seek-safe and visually alive at 60fps.
- **BGM Bed (`src/audio/bgm.ts`):** Supports user audio files (decoded via FFmpeg to 48kHz stereo PCM and seamlessly looped) OR `--bgm auto` (pure TypeScript deterministic warm ambient synth-pulse chord bed), smoothly faded in/out and dynamically ducked (`-5dB` under SFX, `-10dB` under TTS).
