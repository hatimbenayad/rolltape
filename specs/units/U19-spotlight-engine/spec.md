# Unit Spec: U19 — Focus Spotlight Vignette & Macro Zoom Envelope Engine

- **Issue:** `#39`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#35` (`U15`)

## 1. Objective
Implement `src/motion/spotlight-engine.ts` to compute per-frame normalized spotlight cutouts (`SpotlightFrameState`) smoothly fading around active `targetBox` interactions (with typing-burst hold extension), and verify macro-zoom camera invariants up to `3.2x`.

## 2. Behavioral Requirements
1. **Spotlight Windows:**
   - When `spotlight.enabled === false`, returns inactive frames (`active: false, opacity: 0`).
   - Extracts spotlight windows from `click`, `focus`, and `hover` events containing `targetBox` (respecting `spotlight !== false`).
   - Expands `targetBox` by `radiusPaddingPx` and clamps normalized bounds strictly into `[0, 1]`.
   - Extends active spotlight hold across contiguous `key` events during typing bursts.
   - Applies smooth `180ms` fade-in and `240ms` fade-out reaching peak `dimOpacity`.
2. **Macro Zoom Invariants (`up to 3.2x`):**
   - `solveCameraTimeline` supports `maxZoom` up to `3.2` while preserving strict corner edge-clamping (`focusX ± 0.5/scale in [0, 1]`).

## 3. Acceptance Criteria
- [ ] `solveSpotlightTimeline`, `createInactiveSpotlight`, and `SpotlightFrameState` exported from `src/motion/index.ts`.
- [ ] Vitest proves determinism, normalized box clamping in `[0, 1]`, typing hold extension, disabled mode, and `3.2x` corner edge-clamping.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
