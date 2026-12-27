# Implementation Plan: U28 — BGM Audio Bed & Auto-Ducking

## File Map
- `src/audio/bgm.ts` — `synthesizeAmbientBgmBed`, `decodeAndLoopBgmFile`, and `applyBgmFadesAndDucking`.
- `src/audio/mixer.ts` — Integrate BGM generation/decoding, SFX/TTS envelope ducking, and `bgmMode` in `AudioMixResult`.
- `src/audio/index.ts` — Re-export `./bgm.js`.
- `test/bgm.test.ts` — Unit & mixer integration tests for procedural BGM, FFmpeg file looping, intro/outro fades, and SFX/TTS ducking.
