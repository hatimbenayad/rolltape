import { DEFAULT_SAMPLE_RATE } from "./wav-writer.js";

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * Tactile macOS-style mouse/trackpad click (~26ms double-impulse transient).
 */
export function synthesizeMouseClick(sampleRate = DEFAULT_SAMPLE_RATE): Float32Array {
  const durationSec = 0.026;
  const length = Math.round(sampleRate * durationSec);
  const out = new Float32Array(length);
  const rand = mulberry32(0x1234abcd);

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const noise = rand() * 2 - 1;

    // Initial primary crisp snap
    const envPrimary = Math.exp(-t * 280);
    const snap =
      (Math.sin(2 * Math.PI * 3200 * t) * 0.52 +
        Math.sin(2 * Math.PI * 1150 * t) * 0.34 +
        noise * 0.24) *
      envPrimary;

    // Micro tactile release 6ms later
    const tRel = t - 0.006;
    const release =
      tRel > 0
        ? (Math.sin(2 * Math.PI * 4800 * tRel) * 0.32 + noise * 0.14) *
          Math.exp(-tRel * 420)
        : 0;

    // 0.8ms smooth attack ramp to prevent harsh DC pop
    const attack = Math.min(1, t / 0.0008);
    out[i] = (snap + release) * attack * 0.42;
  }

  return out;
}

/**
 * Soft low-fatigue mechanical keystroke thock with deterministic per-key pitch variance.
 */
export function synthesizeKeystroke(
  sampleRate = DEFAULT_SAMPLE_RATE,
  seed = 1,
  isShortcut = false,
): Float32Array {
  const durationSec = isShortcut ? 0.032 : 0.022;
  const length = Math.round(sampleRate * durationSec);
  const out = new Float32Array(length);
  const rand = mulberry32((seed + 1) * 0x9e3779b1);

  // Subtle ±6% pitch variation makes typing sound organic instead of machine-gunning
  const pitchRatio = 0.94 + rand() * 0.12;
  const bodyFreq = (isShortcut ? 560 : 880) * pitchRatio;
  const tickFreq = (isShortcut ? 2100 : 2750) * pitchRatio;

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const noise = rand() * 2 - 1;
    const bodyEnv = Math.exp(-t * (isShortcut ? 150 : 210));
    const tickEnv = Math.exp(-t * 460);
    const attack = Math.min(1, t / 0.001);

    const sample =
      Math.sin(2 * Math.PI * bodyFreq * t) * 0.48 * bodyEnv +
      Math.sin(2 * Math.PI * tickFreq * t) * 0.26 * tickEnv +
      noise * 0.16 * tickEnv;

    out[i] = sample * attack * (isShortcut ? 0.34 : 0.26);
  }

  return out;
}

/**
 * Airy bandpass-swept noise whoosh synced to spring camera zoom-in / zoom-out impulses.
 */
export function synthesizeZoomWhoosh(
  sampleRate = DEFAULT_SAMPLE_RATE,
  direction: "in" | "out" = "in",
): Float32Array {
  const durationSec = 0.22;
  const length = Math.round(sampleRate * durationSec);
  const out = new Float32Array(length);
  const rand = mulberry32(direction === "in" ? 0x51a7c0de : 0x89f0beef);

  // Simple resonant 2-pole state-variable bandpass filter
  let low = 0;
  let band = 0;
  const q = 1.6;

  for (let i = 0; i < length; i += 1) {
    const p = i / Math.max(1, length - 1);
    const white = rand() * 2 - 1;

    const cutoffHz =
      direction === "in" ? 280 + 540 * Math.pow(p, 0.85) : 720 - 460 * Math.pow(p, 0.85);
    const f = Math.min(0.45, 2 * Math.sin((Math.PI * cutoffHz) / sampleRate));

    low += f * band;
    const high = white - low - band / q;
    band += f * high;

    // Smooth Hann bell envelope
    const env = Math.sin(Math.PI * p);
    out[i] = band * env * 0.14;
  }

  return out;
}
