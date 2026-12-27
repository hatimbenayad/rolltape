# Tasks & Verification Checklist: U27

- [x] Create branch `feat/47-transition-sfx` from `develop`.
- [x] Author `specs/units/U27-transition-sfx/{spec,plan,tasks}.md`.
- [x] Implement `synthesizeTransitionWhip` and `synthesizeTitlePop` in `src/audio/sfx-synth.ts`.
- [x] Update `src/audio/mixer.ts` for stitched multi-scene timestamp mapping and mixing `transitionImpulses` + `titleImpulses`.
- [x] Add `test/transition-sfx.test.ts` and update `test/audio.test.ts`.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #47`), wait for green `ci`, squash-merge into `develop`.
