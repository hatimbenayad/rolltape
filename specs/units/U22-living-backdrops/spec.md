# Unit Spec: U22 — Living Animated Backdrops & Bright Apple/Pastel Studio Themes

- **Issue:** `#42`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#35` (`U15`)

## 1. Objective
Expand `src/studio/themes.ts` to all 8 `StudioTheme` palettes (adding `apple-clean`, `pastel-aurora`, and `violet-glow`) with calibrated typography/accent tokens, and build `src/studio/components/AnimatedBackdrop.tsx` rendering seek-safe `sin/cos(frame)` living ambient orbs and subtle vertical light-curtain bars inside `RollTapeComposition.tsx`.

## 2. Behavioral Requirements
1. **8 Complete Studio Themes (`STUDIO_THEMES: Record<StudioTheme, ThemePalette>`):**
   - Existing 5 (`studio-dark`, `aurora`, `sunset`, `slate`, `minimal-light`) enriched with `isLight`, `textPrimary`, `textMuted`, `accentColor`, `accentGradient`, `orbColors`, `lightCurtain`.
   - New 3 bright launch palettes: `apple-clean`, `pastel-aurora`, `violet-glow`.
2. **Deterministic Living Motion (`computeBackdropOrbPositions`, `AnimatedBackdrop`):**
   - Computes 3 smooth orbital `(xPct, yPct, scale)` positions purely from `(frame, fps)` using `sin/cos`.
   - Renders subtle soft radial orbs + translucent light-curtain bars on airy themes (`apple-clean`, `pastel-aurora`).
   - 100% seek-safe and bit-for-bit deterministic.

## 3. Acceptance Criteria
- [ ] `STUDIO_THEMES` exhaustively covers all 8 `StudioTheme` values.
- [ ] `computeBackdropOrbPositions` is proven deterministic and bounded in `[0, 100]` by Vitest.
- [ ] `RollTapeComposition` renders `<AnimatedBackdrop />` cleanly.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
