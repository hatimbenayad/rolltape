# Unit Spec: U05 — Motion Engine (Synthetic Bézier Cursor & Spring-Physics Auto-Zoom)

- **Issue:** `#6`
- **Milestone:** `v0.2.0 - Studio Motion & Audio`
- **Dependencies:** `#3` (`U02`)

## 1. Objective
Implement a 100% pure, deterministic, frame-indexed 60fps math and physics engine under `src/motion/` (depending ONLY on `src/schema/`, zero React/Remotion/Playwright/Node-fs imports) that converts `RollTapeTelemetry` + `RenderConfig` into Screen Studio–grade cursor motion, spring auto-zoom/pan camera trajectories, keystroke HUD state, caption state, and zoom-whoosh impulses.

## 2. Behavioral Requirements
1. **Cubic Bézier Synthetic Cursor (`src/motion/bezier.ts`, `src/motion/cursor-engine.ts`):**
   - Extracts clean waypoints from `click`, `hover`, `focus`, and `pointer` telemetry events while coalescing redundant pre-click pointer samples (`<= 120ms` before click).
   - Computes Fitts'-law travel durations clamped to `[minTravelMs, maxTravelMs]`.
   - Generates natural perpendicular arc control points (`arcCurvature`) and asymmetric eased progress so cursor glides smoothly with soft arrival deceleration.
   - At each `click` event, produces a 180ms cursor scale-down pulse (`1.0 -> 0.82 -> 1.0`) and an expanding radial ripple (`0 -> 30px`, `opacity 0.68 -> 0` over `420ms`).
   - Computes subtle velocity-coupled cursor tilt (`[-5°, +5°]`).
2. **Spring-Physics Auto-Zoom & Pan (`src/motion/spring.ts`, `src/motion/camera-engine.ts`):**
   - Builds camera focus segments from `click`, `focus`, and zoomed `hover` events, clamping requested zoom to `[1.0, maxZoom]`.
   - Extends active zoom hold during contiguous `key` typing bursts and merges nearby focus segments within `mergeWindowMs` to avoid nauseating zoom pumping.
   - Integrates `scale`, `focusX`, and `focusY` via a sub-stepped 2nd-order spring solver (`stiffness`, `damping`, `mass`) at fixed `dt = 1 / fps`.
   - Strictly clamps `(focusX, focusY)` every frame into `[0.5 / scale, 1 - 0.5 / scale]` so the zoomed frame NEVER exposes empty margin outside the recorded viewport.
   - Detects zoom-in / zoom-out transitions and outputs `ZoomImpulse[]` for `U07` audio SFX sync.
3. **HUD & Caption Timeline (`src/motion/timeline.ts`):**
   - Computes per-frame `KeystrokeHudState` (typing burst preview up to 24 chars or shortcut pills like `⌘ K`, `↵` with smooth fade in/out).
   - Computes per-frame `CaptionFrameState` from `telemetry.scenes` with smooth opacity/translateY entrance and exit transitions.
   - `computeMotionTimeline(telemetry, config?)` returns complete `MotionTimeline` for frames `0..totalFrames - 1`.

## 3. Mathematical Invariants (Must Be Proven by Unit Tests)
- **Determinism:** Two invocations with identical inputs return deep-equal timelines bit-for-bit.
- **Zero NaN / Infinity:** Every numeric field across all frames is strictly finite.
- **Edge Clamping:** For every frame `f`, `focusX - 0.5 / scale >= -1e-6`, `focusX + 0.5 / scale <= 1 + 1e-6`, and same for `focusY`; `scale >= 1.0`.
- **Smooth Continuity:** Per-frame scale change `|scale[f] - scale[f-1]|` is bounded (no jump cuts); cursor arrives at exact click coordinates at `tMs = click.tMs`.
- **Disabled Modes:** When `zoom.enabled = false`, `scale === 1.0` and `focus = (0.5, 0.5)` on every frame; when `cursor.enabled = false`, `cursor.visible === false`.

## 4. Acceptance Criteria
- [ ] `src/motion/` has zero imports from `react`, `remotion`, `playwright`, or `node:*`.
- [ ] `computeMotionTimeline` and modular physics helpers exported from `src/motion/index.ts`.
- [ ] Extensive Vitest mathematical invariant suite passes with 100% green tests.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
