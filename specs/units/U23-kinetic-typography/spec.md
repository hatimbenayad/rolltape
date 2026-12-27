# Unit Spec: U23 — Kinetic Typography Scene Engine (`KineticTitleScene`)

- **Issue:** `#43`
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** `#41` (`U21`), `#42` (`U22`)

## 1. Objective
Build `src/studio/components/KineticTitleScene.tsx` rendering Apple/Linear-grade full-screen `"title"` hook cards and `"outro"` CTA lockups with three kinetic animation styles (`blur-reveal`, `caret-type`, `pop`), accent-colored hero word highlights, and pill CTA badges, wired directly into `RollTapeComposition.tsx`.

## 2. Behavioral Requirements
1. **Pure Kinetic Calculators:**
   - `computeKineticWordState(wordIndex, totalWords, progress, animation)`: returns `{ opacity, blurPx, scale, translateYPx }` (0 blur & 1 opacity once word settles).
   - `computeCaretText(headline, progress, frame, fps)`: returns `{ visibleText, showCaret }` smoothly typing characters with a blinking vertical caret bar.
2. **Accent Word & CTA Outro:**
   - Matching `accentWord` renders with `theme.accentGradient` text highlight.
   - `"outro"` scenes render optional `subtitle` and pill `ctaLabel` button with subtle entrance fade/slide.
3. **Composition Wiring:**
   - `RollTapeComposition` renders `<KineticTitleScene />` when `motion.scene.kind === "title" || motion.scene.kind === "outro"`.

## 3. Acceptance Criteria
- [ ] `computeKineticWordState` and `computeCaretText` exported from `src/studio/index.ts` and proven deterministic by Vitest.
- [ ] Real Remotion PNG still renders a `caret-type` title scene on `apple-clean` with valid PNG bytes.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
