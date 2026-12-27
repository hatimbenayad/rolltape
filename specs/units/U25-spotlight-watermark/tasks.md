# Tasks & Verification Checklist: U25

- [x] Create branch `feat/45-spotlight-watermark` from `develop`.
- [x] Author `specs/units/U25-spotlight-watermark/{spec,plan,tasks}.md`.
- [x] Implement `src/studio/components/FocusSpotlight.tsx` and `src/studio/components/BrandWatermark.tsx`.
- [x] Mount both overlays in `src/studio/RollTapeComposition.tsx` and export helpers from `src/studio/index.ts`.
- [x] Write `test/spotlight-watermark.test.ts` (unit + Remotion still verification).
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #45`), wait for green `ci`, squash-merge into `develop`.
