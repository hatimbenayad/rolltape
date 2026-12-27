# Unit Spec: U37 — Motion Graphics Schema (`overlays`, `stat`/`toggle-hero`/`cta-click`, `macro-card`/`tilted-bleed`) & Continuous 3D Drift

- **Issue:** #83

## Purpose
Extend `plan.ts`, `telemetry.ts`, `record/`, and `motion/` to support high-energy SaaS motion graphics:
- Floating animated micro-component overlays (`pill`, `badge`, `notification`, `toggle`, `sparkle`) attachable to any scene.
- Dedicated motion-graphics scene kinds (`stat`, `toggle-hero`, `cta-click`) alongside `title`, `recording`, `outro`.
- Aggressive `macro-card` and `tilted-bleed` recording layouts with continuous 3D camera dolly drift so no frame is ever static.
- `interactionImpulses` emitted on `MotionTimeline` for synchronized click/toggle/stat-pop SFX.

## Acceptance Criteria
1. `SceneKindSchema` includes `recording | title | outro | stat | toggle-hero | cta-click`.
2. `SceneLayoutSchema` includes `center | split-left | split-right | headline-top | macro-card | tilted-bleed`.
3. `SceneOverlaySchema`, `StatBlockSchema`, and `ToggleHeroSchema` validate cleanly and preserve 100% backwards compatibility with v0.1/v0.2 plans & telemetry.
4. `computeMotionTimeline` handles all new interstitial kinds, computes continuous 3D dolly drift on `macro-card`/`tilted-bleed` scenes, and emits `interactionImpulses`.
5. Unit tests in `test/motion-graphics-schema.test.ts` pass green.
