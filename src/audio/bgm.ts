import { execFile } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { DEFAULT_SAMPLE_RATE, parseWavPcm } from "./wav-writer.js";

const execFileAsync = promisify(execFile);

export interface StereoBuffer {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

export const BGM_FADE_IN_MS = 350;
export const BGM_FADE_OUT_MS = 650;
export const BGM_SFX_DUCK_DB = -5;
export const BGM_TTS_DUCK_DB = -10;

export function dbToLinearGain(db: number): number {
  return Math.pow(10, db / 20);
}

// Uplifting modern launch-trailer chord cycle: Cmaj9 -> Am9 -> Fmaj7 -> G6
const AMBIENT_CHORDS_HZ: readonly (readonly number[])[] = [
  [130.81, 196.0, 246.94, 293.66, 329.63], // Cmaj9
  [110.0, 164.81, 196.0, 246.94, 261.63], // Am9
  [87.31, 174.61, 220.0, 261.63, 329.63], // Fmaj7
  [98.0, 196.0, 246.94, 293.66, 329.63], // G6
];

/**
 * Pure TypeScript deterministic ambient synth-pulse chord bed (zero external assets).
 */
export function synthesizeAmbientBgmBed(
  totalSamples: number,
  sampleRate = DEFAULT_SAMPLE_RATE,
): StereoBuffer {
  const safeTotal = Math.max(1, Math.round(totalSamples));
  const left = new Float32Array(safeTotal);
  const right = new Float32Array(safeTotal);

  const bpm = 116;
  const beatSec = 60 / bpm;
  const chordDurationSec = beatSec * 8; // 2 bars per chord (~4.14s)
  const crossfadeSec = 0.25;

  for (let i = 0; i < safeTotal; i += 1) {
    const t = i / sampleRate;
    const chordPos = t / chordDurationSec;
    const chordIdx = Math.floor(chordPos) % AMBIENT_CHORDS_HZ.length;
    const nextChordIdx = (chordIdx + 1) % AMBIENT_CHORDS_HZ.length;
    const withinChordSec = (chordPos - Math.floor(chordPos)) * chordDurationSec;

    const blend =
      withinChordSec > chordDurationSec - crossfadeSec
        ? (withinChordSec - (chordDurationSec - crossfadeSec)) / crossfadeSec
        : 0;
    const currWeight = Math.cos((blend * Math.PI) / 2);
    const nextWeight = Math.sin((blend * Math.PI) / 2);

    // Subtle 116 BPM rhythmic pulse breathing
    const beatPhase = (t / beatSec) % 1;
    const pulseEnv = 0.84 + 0.16 * Math.pow(Math.sin(Math.PI * beatPhase), 2);
    const subPulse = Math.exp(-beatPhase * 4.2);

    const currChord = AMBIENT_CHORDS_HZ[chordIdx]!;
    const nextChord = AMBIENT_CHORDS_HZ[nextChordIdx]!;

    let sumL = 0;
    let sumR = 0;

    for (let v = 0; v < currChord.length; v += 1) {
      const fCurr = currChord[v]!;
      const fNext = nextChord[v]!;
      const voiceAmp = v === 0 ? 0.26 * (0.65 + 0.35 * subPulse) : 0.14;

      // Subtle stereo chorus detune for wide, airy studio pad
      const detuneL = 1 - 0.0022 * ((v % 2) * 2 - 1);
      const detuneR = 1 + 0.0022 * ((v % 2) * 2 - 1);

      const sCurrL =
        Math.sin(2 * Math.PI * fCurr * detuneL * t) +
        0.18 * Math.sin(2 * Math.PI * fCurr * 2 * detuneL * t);
      const sCurrR =
        Math.sin(2 * Math.PI * fCurr * detuneR * t) +
        0.18 * Math.sin(2 * Math.PI * fCurr * 2 * detuneR * t);

      if (blend > 0) {
        const sNextL =
          Math.sin(2 * Math.PI * fNext * detuneL * t) +
          0.18 * Math.sin(2 * Math.PI * fNext * 2 * detuneL * t);
        const sNextR =
          Math.sin(2 * Math.PI * fNext * detuneR * t) +
          0.18 * Math.sin(2 * Math.PI * fNext * 2 * detuneR * t);

        sumL += (sCurrL * currWeight + sNextL * nextWeight) * voiceAmp;
        sumR += (sCurrR * currWeight + sNextR * nextWeight) * voiceAmp;
      } else {
        sumL += sCurrL * voiceAmp;
        sumR += sCurrR * voiceAmp;
      }
    }

    // Soft gentle shimmer arpeggio ping on every half-beat
    const arpStep = Math.floor(t / (beatSec * 0.5));
    const arpLocal = (t / (beatSec * 0.5)) % 1;
    const arpFreq = currChord[(arpStep % (currChord.length - 1)) + 1]! * 2;
    const arpEnv = Math.min(1, arpLocal / 0.04) * Math.exp(-arpLocal * 6.5);
    const arpSample = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * 0.045;

    left[i] = (sumL * pulseEnv + arpSample * 0.9) * 0.42;
    right[i] = (sumR * pulseEnv + arpSample * 1.1) * 0.42;
  }

  return { left, right, sampleRate };
}

/**
 * Decodes an arbitrary user audio file (MP3, WAV, M4A, OGG) via FFmpeg to stereo PCM
 * at `sampleRate` and seamlessly loops or trims it to `totalSamples`.
 */
export async function decodeAndLoopBgmFile(
  filePath: string,
  totalSamples: number,
  sampleRate = DEFAULT_SAMPLE_RATE,
): Promise<StereoBuffer> {
  const safeTotal = Math.max(1, Math.round(totalSamples));
  const resolved = path.resolve(filePath);
  const tmpDir = path.join(
    os.tmpdir(),
    `rolltape-bgm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  );
  await mkdir(tmpDir, { recursive: true });
  const tmpWav = path.join(tmpDir, "bgm-decoded.wav");

  try {
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        resolved,
        "-ar",
        String(sampleRate),
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        "-f",
        "wav",
        tmpWav,
      ],
      { timeout: 30_000 },
    );

    const decoded = parseWavPcm(await readFile(tmpWav));
    const srcLen = decoded.left.length;
    const left = new Float32Array(safeTotal);
    const right = new Float32Array(safeTotal);

    if (srcLen === 0) {
      return { left, right, sampleRate };
    }

    const xfadeSamples = Math.min(Math.round(sampleRate * 0.02), Math.floor(srcLen / 4));
    for (let i = 0; i < safeTotal; i += 1) {
      const pos = i % srcLen;
      let l = decoded.left[pos] ?? 0;
      let r = decoded.right[pos] ?? 0;

      // Short crossfade at loop wrap points to avoid clicks on looped tracks
      if (i >= srcLen && pos < xfadeSamples && xfadeSamples > 0) {
        const p = pos / xfadeSamples;
        const tailIdx = srcLen - xfadeSamples + pos;
        const tailL = decoded.left[tailIdx] ?? 0;
        const tailR = decoded.right[tailIdx] ?? 0;
        l = tailL * (1 - p) + l * p;
        r = tailR * (1 - p) + r * p;
      }

      left[i] = l;
      right[i] = r;
    }

    return { left, right, sampleRate };
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export interface ApplyBgmEnvelopeOptions {
  bgm: StereoBuffer;
  volume: number;
  sfxLeft: Float32Array;
  sfxRight: Float32Array;
  ttsMask: Uint8Array;
  fadeInMs?: number;
  fadeOutMs?: number;
  sfxDuckDb?: number;
  ttsDuckDb?: number;
}

/**
 * Applies smooth intro fade-in (350ms), outro fade-out (650ms), and envelope-smoothed
 * automatic ducking (-5dB under SFX transients, -10dB under TTS narration).
 */
export function applyBgmFadesAndDucking(options: ApplyBgmEnvelopeOptions): StereoBuffer {
  const { bgm, volume, sfxLeft, sfxRight, ttsMask } = options;
  const totalSamples = bgm.left.length;
  const sampleRate = bgm.sampleRate;
  const fadeInSamples = Math.max(1, Math.round(((options.fadeInMs ?? BGM_FADE_IN_MS) / 1000) * sampleRate));
  const fadeOutSamples = Math.max(1, Math.round(((options.fadeOutMs ?? BGM_FADE_OUT_MS) / 1000) * sampleRate));

  const sfxDuckGain = dbToLinearGain(options.sfxDuckDb ?? BGM_SFX_DUCK_DB);
  const ttsDuckGain = dbToLinearGain(options.ttsDuckDb ?? BGM_TTS_DUCK_DB);

  // One-pole attack/release smoothing coefficients for artifact-free ducking
  const attackCoeff = 1 - Math.exp(-1 / (0.018 * sampleRate));
  const releaseCoeff = 1 - Math.exp(-1 / (0.14 * sampleRate));
  const sfxHoldSamples = Math.round(0.085 * sampleRate);

  const outLeft = new Float32Array(totalSamples);
  const outRight = new Float32Array(totalSamples);

  let currentDuck = 1.0;
  let sfxHoldCounter = 0;

  for (let i = 0; i < totalSamples; i += 1) {
    // Smooth cosine-squared intro & outro fades
    let fadeGain = 1.0;
    if (i < fadeInSamples) {
      const p = i / fadeInSamples;
      fadeGain *= Math.pow(Math.sin((p * Math.PI) / 2), 2);
    }
    const remaining = totalSamples - 1 - i;
    if (remaining < fadeOutSamples) {
      const p = Math.max(0, remaining) / fadeOutSamples;
      fadeGain *= Math.pow(Math.sin((p * Math.PI) / 2), 2);
    }

    // Detect SFX transient activity with short hold window
    const sfxEnergy = Math.abs(sfxLeft[i] ?? 0) + Math.abs(sfxRight[i] ?? 0);
    if (sfxEnergy > 0.025) {
      sfxHoldCounter = sfxHoldSamples;
    } else if (sfxHoldCounter > 0) {
      sfxHoldCounter -= 1;
    }

    let targetDuck = 1.0;
    if (ttsMask[i] === 1) {
      targetDuck = Math.min(targetDuck, ttsDuckGain);
    } else if (sfxHoldCounter > 0) {
      targetDuck = Math.min(targetDuck, sfxDuckGain);
    }

    const coeff = targetDuck < currentDuck ? attackCoeff : releaseCoeff;
    currentDuck += (targetDuck - currentDuck) * coeff;

    const gain = volume * fadeGain * currentDuck;
    outLeft[i] = (bgm.left[i] ?? 0) * gain;
    outRight[i] = (bgm.right[i] ?? 0) * gain;
  }

  return { left: outLeft, right: outRight, sampleRate };
}
