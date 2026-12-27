import type { SceneTransition } from "../schema/index.js";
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

const TRANSITION_SEEDS: Record<Exclude<SceneTransition, "none">, number> = {
  "whip-left": 0x7a11c0de,
  "whip-up": 0x4b99d00d,
  "blur-zoom": 0x2c63feed,
  fade: 0x61e2face,
};

/**
 * Punchy cinematic transition whoosh distinct from subtle zoom whooshes.
 */
export function synthesizeTransitionWhip(
  sampleRate = DEFAULT_SAMPLE_RATE,
  kind: Exclude<SceneTransition, "none"> = "whip-left",
): Float32Array {
  const durationSec = kind === "fade" ? 0.24 : kind === "blur-zoom" ? 0.3 : 0.26;
  const length = Math.round(sampleRate * durationSec);
  const out = new Float32Array(length);
  const rand = mulberry32(TRANSITION_SEEDS[kind]);

  let low = 0;
  let band = 0;
  const q = kind === "blur-zoom" ? 2.2 : kind === "fade" ? 1.2 : 1.9;
  let subPhase = 0;
  let shimmerPhase = 0;

  for (let i = 0; i < length; i += 1) {
    const p = i / Math.max(1, length - 1);
    const white = rand() * 2 - 1;

    // Asymmetric fast-rise / smooth-tail bell peaking near p=0.38
    const shapedBell = Math.sin(Math.PI * Math.pow(p, 0.72));

    let cutoffHz: number;
    let subGain = 0;
    let shimmerGain = 0;
    let airGain = 0.24;

    if (kind === "whip-left") {
      cutoffHz = 220 + 1650 * Math.sin(Math.PI * Math.pow(p, 0.78));
      subGain = 0.16;
    } else if (kind === "whip-up") {
      cutoffHz = 260 + 1900 * Math.pow(p, 0.7) * (1 - p * 0.35);
      subGain = 0.14;
    } else if (kind === "blur-zoom") {
      cutoffHz = 180 + 1350 * Math.sin(Math.PI * p);
      subGain = 0.19;
      shimmerGain = 0.07;
      airGain = 0.22;
    } else {
      cutoffHz = 240 + 420 * Math.sin(Math.PI * p);
      airGain = 0.12;
    }

    const f = Math.min(0.46, 2 * Math.sin((Math.PI * cutoffHz) / sampleRate));
    low += f * band;
    const high = white - low - band / q;
    band += f * high;

    // Sub-bass air thump swept downward across the whip peak
    const subHz = 105 - 58 * p;
    subPhase += (2 * Math.PI * subHz) / sampleRate;
    const subSample = Math.sin(subPhase) * subGain * Math.pow(shapedBell, 1.4);

    // Subtle glass shimmer overtone on blur-zoom transitions
    const shimmerHz = 440 + 520 * p;
    shimmerPhase += (2 * Math.PI * shimmerHz) / sampleRate;
    const shimmerSample = Math.sin(shimmerPhase) * shimmerGain * Math.pow(shapedBell, 1.8);

    out[i] = band * shapedBell * airGain + subSample + shimmerSample;
  }

  return out;
}

/**
 * Warm, restrained Apple-style marimba/glass pop transient for kinetic title & outro beats.
 */
export function synthesizeTitlePop(
  sampleRate = DEFAULT_SAMPLE_RATE,
  variant: "title" | "outro" = "title",
): Float32Array {
  const durationSec = variant === "outro" ? 0.18 : 0.14;
  const length = Math.round(sampleRate * durationSec);
  const out = new Float32Array(length);

  // Warm fifth interval: C5+G5 for hook titles, E5+B5 for resolving outros
  const f1 = variant === "title" ? 523.25 : 659.25;
  const f2 = variant === "title" ? 783.99 : 987.77;
  const f3 = f1 * 2;

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.0025);
    const bodyEnv = Math.exp(-t * (variant === "outro" ? 20 : 28));
    const overtoneEnv = Math.exp(-t * 58);

    const fundamental = Math.sin(2 * Math.PI * f1 * t) * 0.54 * bodyEnv;
    const fifth = Math.sin(2 * Math.PI * f2 * t) * 0.24 * overtoneEnv;
    const glassOctave = Math.sin(2 * Math.PI * f3 * t) * 0.12 * overtoneEnv;

    out[i] = (fundamental + fifth + glassOctave) * attack * 0.28;
  }

  return out;
}
