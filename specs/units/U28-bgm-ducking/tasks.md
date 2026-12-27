# Tasks & Verification Checklist: U28

- [x] Create branch `feat/48-bgm-ducking` from `develop`.
- [x] Author `specs/units/U28-bgm-ducking/{spec,plan,tasks}.md`.
- [x] Implement `src/audio/bgm.ts` (`synthesizeAmbientBgmBed`, `decodeAndLoopBgmFile`, `applyBgmFadesAndDucking`).
- [x] Integrate BGM + auto-ducking in `src/audio/mixer.ts` and export from `src/audio/index.ts`.
- [x] Write `test/bgm.test.ts` verifying looping, procedural bed, fade-in/out, and SFX/TTS ducking.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [x] Open PR (`Closes #48`), wait for green `ci`, squash-merge into `develop`.
