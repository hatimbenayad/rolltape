# Unit Spec: U36 — Native `kokoro-js` Local Voiceover, Voice-Driven Pacing & `--voice` Flags

- **Issue:** #81

## Purpose
Upgrade `KokoroTtsProvider` to run Kokoro-82M natively in Node.js via `kokoro-js` (optional ONNX dependency, cached in-process, zero Python setup), add voice-driven scene pacing so interstitial `title`/`outro` scenes expand to fit spoken narration without bleeding across cuts, and expose `--voice` / `--voice-speed` across CLI and MCP `render_video`.

## Acceptance Criteria
1. `RenderConfigSchema` supports `voice?: string` and `voiceSpeed: number` (`0.6..1.6`, default `1.05`).
2. `KokoroTtsProvider` synthesizes speech natively via `kokoro-js` (`onnx-community/Kokoro-82M-v1.0-ONNX`, `dtype: "q8"`, `device: "cpu"`), caches the loaded model in-process, normalizes output to 48kHz stereo WAV, and falls back to external `kokoro-tts` CLI if `kokoro-js` is unavailable.
3. `buildStudioAudioTrack` pre-synthesizes TTS scene clips, expands interstitial (`title`/`outro`) `durationMs` to `max(durationMs, clipDurationMs + 300)` when needed, recomputes the stitched timeline, and returns `adjustedTelemetry` so `renderStudioVideo` stays 100% synced.
4. CLI (`--voice`, `--voice-speed`) and MCP `render_video` (`voice`, `voiceSpeed`) automatically enable `audio: "tts"` and `ttsProvider: "kokoro"` when `voice` is specified without explicit override.
5. `test/kokoro-tts.test.ts` verifies `kokoro-js` runtime caching, voice-driven interstitial expansion, BGM `-10dB` ducking under voice, and CLI `--voice` flag resolution.
