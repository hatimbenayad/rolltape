# Tasks & Verification Checklist: U07

- [x] Create branch `feat/8-audio-engine` from `develop`.
- [x] Author `specs/units/U07-audio-engine/{spec,plan,tasks}.md`.
- [x] Implement `src/audio/{wav-writer,sfx-synth,tts,mixer,index}.ts`.
- [x] Write `test/audio.test.ts` covering WAV headers, clipping protection, event sync, TTS fallback, and muxed MP4 audio verification.
- [x] Verify `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`.
- [ ] Open PR (`Closes #8`), wait for green `ci`, squash-merge into `develop`.
