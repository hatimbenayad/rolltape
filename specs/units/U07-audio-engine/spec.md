# Unit Spec: U07 — Audio Engine (Procedural SFX & Pluggable Local TTS)

- **Issue:** `#8`
- **Milestone:** `v0.2.0 - Studio Motion & Audio`
- **Dependencies:** `#3` (`U02`), `#6` (`U05`), `#7` (`U06`)

## 1. Objective
Implement `src/audio/` with a zero-external-asset procedural 48kHz stereo PCM/WAV synthesizer (tactile mouse clicks, organic keystrokes, subtle zoom whooshes) synced frame-accurately to `telemetry.json` and `MotionTimeline.zoomImpulses`, plus a pluggable local TTS voiceover interface (`silent` default, optional `kokoro` / `edge-tts`) with graceful fallback and automatic SFX ducking.

## 2. Behavioral Requirements
1. **RIFF WAV Encoder & Decoder (`src/audio/wav-writer.ts`):**
   - Encodes stereo `Float32Array` buffers into valid 48kHz 16-bit PCM RIFF/WAVE files with soft peak limiting (`<= 0.92` linear, zero hard clipping).
   - Decodes 16-bit mono/stereo PCM WAV files back into normalized `Float32Array` channels for voiceover mixing.
2. **Procedural SFX Synthesizer (`src/audio/sfx-synth.ts`):**
   - Deterministic seeded synthesis (identical inputs yield identical PCM bytes).
   - `synthesizeMouseClick`: crisp ~24ms tactile click transient.
   - `synthesizeKeystroke`: soft ~20ms low-fatigue thock with deterministic per-key pitch variation (`±6%`) and fuller resonance for shortcut/Enter keys.
   - `synthesizeZoomWhoosh`: airy ~220ms state-variable bandpass noise sweep (`in` rising, `out` descending).
3. **Pluggable TTS Providers (`src/audio/tts.ts`):**
   - `TtsProvider` interface with built-in `SilentTtsProvider` (`silent`), `EdgeTtsProvider` (`edge-tts`), and `KokoroTtsProvider` (`kokoro`).
   - Gracefully detects missing external TTS binaries via `isAvailable()` and falls back without throwing, reporting `fallbackReason`.
4. **Master Timeline Mixer (`src/audio/mixer.ts`):**
   - `buildStudioAudioTrack` supports `audio: "off" | "sfx" | "tts"`.
   - Places click SFX (with subtle stereo imaging `±18%` following cursor X), keystroke SFX, and zoom-whoosh SFX at exact telemetry/motion timestamps.
   - In `tts` mode, synthesizes scene narration clips, overlays them centered at scene `startMs`, and ducks overlapping SFX.

## 3. Edge Cases
- `audio === "off"`: skips WAV creation and returns `audioPath: undefined`.
- Dense simultaneous click/key events: soft limiter prevents integer wraparound or hard clipping (`|sample| <= 1.0`).
- Unavailable TTS CLI (`kokoro` or `edge-tts` not installed): degrades cleanly to SFX mix + non-empty `fallbackReason`.

## 4. Acceptance Criteria
- [ ] `buildStudioAudioTrack`, `encodeStereoWav`, `parseWavPcm`, `synthesizeMouseClick`, `synthesizeKeystroke`, `synthesizeZoomWhoosh`, and TTS providers exported from `src/audio/index.ts`.
- [ ] Unit tests prove RIFF WAV header validity, determinism, zero clipping, exact event-timestamp energy alignment, and graceful TTS fallback.
- [ ] Integration test proves `renderStudioVideo` muxes generated `mix.wav` cleanly (`probeMedia.hasAudio === true`).
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build` pass with zero warnings.
