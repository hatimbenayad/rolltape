# Unit Spec: U17 — Launch Pacing Profile & Macro-Zoom / Spotlight Salience Hints

- **Issue:** `#37`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#36` (`U16`)

## 1. Objective
Add deterministic `PACING_PROFILES` (`demo` vs `launch`) in `src/discover/salience.ts` so `pacing: "launch"` produces brisk 1.5–2.5s commercial cuts with tighter wait/settle/typing budgets, macro close-up zooms (`2.25x–2.45x`), `spotlight: true` on hero clicks/inputs, and rhythmic scene transitions (`blur-zoom`, `whip-left`, `whip-up`).

## 2. Behavioral Requirements
1. **Exported Pacing Profiles (`PACING_PROFILES`, `getPacingProfile`):**
   - `demo`: matches `v0.1.0` default timings (`wait: 750ms`, `typeDelayMs: 45`, `clickSettleMs: 450`, `ctaZoom: 1.6`, `inputZoom: 1.7`, `spotlightHero: false`).
   - `launch`: accelerated commercial timings (`wait: 360ms`, `typeDelayMs: 26`, `clickSettleMs: 280`, `ctaZoom: 2.25`, `inputZoom: 2.45`, `spotlightHero: true`, transitions `blur-zoom` / `whip-left` / `whip-up`).
2. **Smart Defaulting:**
   - When `style === "launch"` and `pacing` is omitted, defaults to `pacing = "launch"`.
   - When `style === "studio"` and `pacing` is omitted, defaults to `pacing = "demo"`.
   - Explicit `pacing` always overrides the style default.

## 3. Acceptance Criteria
- [ ] `pacing: "launch"` total step wait/settle budget is strictly smaller than `pacing: "demo"`.
- [ ] Hero CTA/input steps receive `zoom >= 2.2` and `spotlight: true` under `pacing: "launch"`.
- [ ] Rhythmic scene transitions (`blur-zoom`, `whip-left`, `whip-up`) are applied cleanly.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
