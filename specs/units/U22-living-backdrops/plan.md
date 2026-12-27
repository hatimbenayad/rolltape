# Implementation Plan: U22 — Living Animated Backdrops & Bright Themes

## File Map
- `src/studio/themes.ts` — Exhaustive `Record<StudioTheme, ThemePalette>` with `apple-clean`, `pastel-aurora`, `violet-glow`, and typography/orb tokens.
- `src/studio/components/AnimatedBackdrop.tsx` — Pure `computeBackdropOrbPositions` + `AnimatedBackdrop` React component.
- `src/studio/RollTapeComposition.tsx` — Mount `<AnimatedBackdrop />`.
- `src/studio/index.ts` — Export `computeBackdropOrbPositions`.
- `skills/rolltape/SKILL.md` & `SKILL.md` — Sync the 3 new theme names into the themes bullet so `skill.test.ts` stays 100% aligned.
- `test/studio.test.ts` — Assert all 8 themes and deterministic orb kinematics.
