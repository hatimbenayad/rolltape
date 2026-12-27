# Unit Spec: U27 — Procedural Transition Whip-Whoosh & Kinetic Title Pop SFX

- **Issue:** #47
- **Milestone:** `v0.2.0 - Launch Video Engine`
- **Dependencies:** U21 (`#41`)

## 1. Purpose
Extend `src/audio/sfx-synth.ts` and `src/audio/mixer.ts` with zero-asset procedural launch-trailer sound design synced frame-accurately to `MotionTimeline.transitionImpulses` and `MotionTimeline.titleImpulses`, while mapping recording click/key/TTS events cleanly onto the stitched multi-scene output clock.

## 2. Public Interfaces
- `synthesizeTransitionWhip(sampleRate?: number, kind?: Exclude<SceneTransition, "none">): Float32Array`
- `synthesizeTitlePop(sampleRate?: number, variant?: "title" | "outro"): Float32Array`
- `AudioMixResult.sfxCounts` extended with `transitions: number` and `titlePops: number`.

## 3. Acceptance Criteria
1. `synthesizeTransitionWhip(sampleRate, kind)` generates punchy, deterministic directional whip (`whip-left`, `whip-up`), resonant `blur-zoom`, and airy `fade` whooshes distinct from `synthesizeZoomWhoosh`.
2. `synthesizeTitlePop(sampleRate, variant)` generates a warm, restrained marimba/glass transient for `title` and `outro` beats without DC clicks or harsh peaks.
3. `buildStudioAudioTrack` aligns recording events (`click`, `key`), `zoomImpulses`, `transitionImpulses`, `titleImpulses`, and optional TTS clips onto the stitched `timeline.durationMs` clock with full headroom safety (`|sample| <= 0.95` after soft limiter).
4. Vitest tests prove determinism, WAV validity, zero clipping, and timestamp energy alignment on a multi-scene launch timeline.
