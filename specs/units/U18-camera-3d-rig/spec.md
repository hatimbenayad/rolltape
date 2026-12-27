# Unit Spec: U18 — Pure 3D Perspective Camera Rig

- **Issue:** `#38`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#35` (`U15`)

## 1. Objective
Implement a 100% pure, deterministic 60fps 3D camera solver under `src/motion/camera3d.ts` (zero React/Playwright/Node-fs deps) that drives CSS 3D perspective sweeps (`rotateX`, `rotateY`, `rotateZ`) and diagonal glass bezel sheen (`sheenPos`) from `RollTapeTelemetry` + `Camera3DConfig`.

## 2. Behavioral Requirements
1. **Disabled Mode:** When `camera3d.enabled === false`, every frame has `rotateXDeg = 0`, `rotateYDeg = 0`, `rotateZDeg = 0`, `sheenPos = 0.5`.
2. **Sweeping Entrance:** Starts at `(entrancePitchDeg, entranceYawDeg, entranceYawDeg * 0.15)` at frame 0 and springs smoothly toward `0°`.
3. **Action-Coupled Micro-Tilt:** Active `click`/`focus` targets gently tilt the 3D window plane proportionally to the clicked quadrant (`±clickTiltDeg`).
4. **Showcase Scroll Pitch:** Contiguous `scroll` bursts apply a subtle forward showcase pitch (`+8°`).
5. **Specular Sheen:** `sheenPos` in `[0, 1]` shifts continuously with yaw/pitch angles.

## 3. Acceptance Criteria
- [ ] `solveCamera3DTimeline` and `Camera3DFrameState` exported from `src/motion/index.ts`.
- [ ] Vitest proves bit-for-bit determinism, zero NaNs, bounded angles & angular velocity, opposite yaw polarity for left vs right clicks, and disabled identity.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
