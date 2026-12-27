# Tasks & Verification Checklist: U26

- [x] Create branch `feat/46-launch-layouts-transitions` from `develop`.
- [x] Author `specs/units/U26-launch-layouts-transitions/{spec,plan,tasks}.md`.
- [x] Upgrade `computeWindowLayout` in `src/studio/presets.ts` for `center`, `split-left`, `split-right`, and `headline-top`.
- [x] Implement `src/studio/components/SceneCopyOverlay.tsx`.
- [x] Upgrade `src/studio/RollTapeComposition.tsx` with `<Sequence>` + `startFrom` video alignment, `SceneCopyOverlay`, and `buildTransitionStageStyle` whip-blur envelope.
- [x] Write `test/launch-layouts-transitions.test.ts` including multi-scene launch MP4 render + `ffprobe` check.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Visually inspect a rendered split-left 3D launch still via `read_file`.
- [x] Open PR (`Closes #46`), wait for green `ci`, squash-merge into `develop`.
