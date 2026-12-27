# Implementation Plan: U27 — Transition Whip & Title Pop SFX

## File Map
- `src/audio/sfx-synth.ts` — Add `synthesizeTransitionWhip` and `synthesizeTitlePop`.
- `src/audio/mixer.ts` — Map recording click/key timestamps through `timeline.segments` onto stitched output timeline, mix `timeline.transitionImpulses` and `timeline.titleImpulses`, and expose `transitions` & `titlePops` in `sfxCounts`.
- `test/audio.test.ts` — Update `sfxCounts` off-mode equality check for new `transitions` / `titlePops` fields.
- `test/transition-sfx.test.ts` — Unit + mixer integration tests verifying determinism, waveform distinction, headroom, and exact timestamp alignment across a 3-scene launch timeline.
