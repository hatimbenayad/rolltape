# Implementation Plan: U07 — Audio Engine

## File Map
- `src/audio/wav-writer.ts` — `SAMPLE_RATE`, `encodeStereoWav`, `parseWavPcm`, soft limiter helper.
- `src/audio/sfx-synth.ts` — Seeded deterministic PRNG + `synthesizeMouseClick`, `synthesizeKeystroke`, `synthesizeZoomWhoosh`.
- `src/audio/tts.ts` — `TtsProvider` interface, `SilentTtsProvider`, `EdgeTtsProvider`, `KokoroTtsProvider`, `resolveTtsProvider`.
- `src/audio/mixer.ts` — `buildStudioAudioTrack`, stereo placement, narration ducking, and `AudioMixResult`.
- `src/audio/index.ts` — Barrel exports.
- `test/audio.test.ts` — Unit tests for WAV binary structure, peak headroom, timestamp energy alignment, determinism, TTS mock + missing-binary fallback, and muxed MP4 audio stream test.
