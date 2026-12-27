# Unit Spec: U20 — Directional Whip-Pan & Blur-Zoom Scene Transition Physics

- **Issue:** `#40`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#34` (`U14`)

## 1. Objective
Implement `src/motion/transitions.ts` computing pure, deterministic per-frame transition envelopes (`offsetXRatio`, `offsetYRatio`, `blurPx`, `scale`, `opacity`) across scene seams (`whip-left`, `whip-up`, `blur-zoom`, `fade`, `none`) and emitting `TransitionImpulse[]` for `U27` whip-whoosh audio sync.

## 2. Behavioral Requirements
1. **Identity at Rest:** Outside active seam windows (`[seam.tMs - half, seam.tMs + half]`), returns exact identity (`active: false`, `offsetXRatio: 0`, `offsetYRatio: 0`, `blurPx: 0`, `scale: 1`, `opacity: 1`).
2. **Symmetric Seam Envelopes:**
   - `whip-left`: smooth horizontal acceleration out + opposite-side deceleration in + peak blur `<= 14px`.
   - `whip-up`: smooth vertical acceleration out + deceleration in + peak blur `<= 14px`.
   - `blur-zoom`: smooth bell-curved zoom punch (`scale > 1`) + radial blur `<= 16px`.
   - `fade`: smooth opacity dip with subtle soft blur.
3. **Audio Impulse Emission:** Emits one `TransitionImpulse` (`tMs`, `frame`, `kind`) per non-`"none"` seam.

## 3. Acceptance Criteria
- [ ] `solveTransitionTimeline`, `evaluateTransitionAt`, `createIdentityTransition`, `TransitionFrameState`, `TransitionImpulse` exported from `src/motion/index.ts`.
- [ ] Unit tests prove exact identity at rest, peak blur/offset at seam, zero NaNs, determinism, and impulse count parity.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
