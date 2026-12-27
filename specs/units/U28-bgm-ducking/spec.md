# Unit Spec: U28 — BGM Audio Bed (`--bgm file|auto|off`), Procedural Ambient Pulse & Auto-Ducking

- **Issue:** #48
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U15 (`#35`), U27 (`#47`)

## 1. Purpose
Add `src/audio/bgm.ts` and integrate optional background music into `src/audio/mixer.ts` supporting both zero-asset deterministic procedural ambient beds (`bgm.mode = "auto"`) and user-supplied MP3/WAV tracks decoded and seamlessly looped via FFmpeg (`bgm.mode = "file"`), with smooth intro/outro fades and automatic envelope ducking under SFX and TTS narration.

## 2. Public Interfaces
- `synthesizeAmbientBgmBed(totalSamples: number, sampleRate?: number): StereoBuffer`
- `decodeAndLoopBgmFile(filePath: string, totalSamples: number, sampleRate?: number): Promise<StereoBuffer>`
- `applyBgmFadesAndDucking(params): StereoBuffer`
- `AudioMixResult.bgmMode: BgmMode`

## 3. Acceptance Criteria
1. `bgm.mode = "file"` decodes user audio (MP3/WAV/M4A/OGG) via FFmpeg to 48kHz stereo PCM and seamlessly loops (with short wrap crossfade) or trims to exact video duration.
2. `bgm.mode = "auto"` synthesizes a clean, subtle, zero-asset deterministic ambient synth-pulse chord bed in pure TypeScript.
3. Applies smooth intro fade-in (350ms), outro fade-out (650ms), and smooth envelope ducking (`-5dB` under SFX transients, `-10dB` under TTS narration).
4. Vitest tests prove BGM looping, procedural `--bgm auto` non-silence, fade-in/fade-out envelopes, and SFX/TTS ducking attenuation.
