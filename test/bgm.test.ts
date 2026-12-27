import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_SAMPLE_RATE,
  applyBgmFadesAndDucking,
  buildStudioAudioTrack,
  decodeAndLoopBgmFile,
  encodeStereoWav,
  parseWavPcm,
  synthesizeAmbientBgmBed,
} from "../src/audio/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

function rmsRange(buf: Float32Array, start: number, end: number): number {
  let sumSq = 0;
  const lo = Math.max(0, start);
  const hi = Math.min(buf.length, end);
  const count = Math.max(1, hi - lo);
  for (let i = lo; i < hi; i += 1) {
    const v = buf[i] ?? 0;
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / count);
}

describe("U28 BGM Audio Bed (--bgm auto|file) & Auto-Ducking", () => {
  it("synthesizes a deterministic, non-silent, stereo procedural ambient chord bed", () => {
    const samples = DEFAULT_SAMPLE_RATE * 2;
    const bedA = synthesizeAmbientBgmBed(samples, DEFAULT_SAMPLE_RATE);
    const bedB = synthesizeAmbientBgmBed(samples, DEFAULT_SAMPLE_RATE);

    expect(bedA.left).toEqual(bedB.left);
    expect(bedA.right).toEqual(bedB.right);
    expect(bedA.left).not.toEqual(bedA.right); // subtle stereo chorus width

    const rms = rmsRange(bedA.left, 0, samples);
    expect(rms).toBeGreaterThan(0.03);
    expect(rms).toBeLessThan(0.5);
  });

  it("applies 350ms intro fade-in, 650ms outro fade-out, and -5dB SFX / -10dB TTS ducking", () => {
    const sr = 24_000;
    const total = sr * 3; // 3 seconds
    const constant = new Float32Array(total).fill(0.5);
    const bgm = { left: constant, right: new Float32Array(constant), sampleRate: sr };

    const sfxLeft = new Float32Array(total);
    const sfxRight = new Float32Array(total);
    // Active SFX burst from 1.0s .. 1.3s
    for (let i = sr; i < Math.round(1.3 * sr); i += 1) {
      sfxLeft[i] = 0.2;
      sfxRight[i] = 0.2;
    }

    const ttsMask = new Uint8Array(total);
    // Active TTS narration from 1.7s .. 2.1s
    for (let i = Math.round(1.7 * sr); i < Math.round(2.1 * sr); i += 1) {
      ttsMask[i] = 1;
    }

    const out = applyBgmFadesAndDucking({
      bgm,
      volume: 1.0,
      sfxLeft,
      sfxRight,
      ttsMask,
    });

    // Intro starts near 0 and rises smoothly
    expect(Math.abs(out.left[0]!)).toBeLessThan(0.001);
    const steadyRms = rmsRange(out.left, Math.round(0.55 * sr), Math.round(0.85 * sr));
    expect(steadyRms).toBeGreaterThan(0.48);

    // SFX ducking (~ -5dB => linear ~0.562 => 0.5 * 0.562 = ~0.281)
    const sfxDuckedRms = rmsRange(out.left, Math.round(1.12 * sr), Math.round(1.28 * sr));
    expect(sfxDuckedRms).toBeLessThan(steadyRms * 0.65);
    expect(sfxDuckedRms).toBeGreaterThan(steadyRms * 0.45);

    // TTS ducking (~ -10dB => linear ~0.316 => 0.5 * 0.316 = ~0.158)
    const ttsDuckedRms = rmsRange(out.left, Math.round(1.85 * sr), Math.round(2.05 * sr));
    expect(ttsDuckedRms).toBeLessThan(sfxDuckedRms * 0.68);
    expect(ttsDuckedRms).toBeGreaterThan(steadyRms * 0.25);

    // Outro fade-out tail approaches 0 cleanly
    expect(Math.abs(out.left[total - 1]!)).toBeLessThan(0.001);
    const tailRms = rmsRange(out.left, Math.round(2.85 * sr), total);
    expect(tailRms).toBeLessThan(steadyRms * 0.15);
  });

  describe("FFmpeg BGM file decoding, looping & mixer integration", () => {
    let tmpDir: string;
    let shortLoopWav: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u28-"));
      shortLoopWav = path.join(tmpDir, "loop.wav");
      // 0.4s constant 220Hz tone WAV
      const len = Math.round(DEFAULT_SAMPLE_RATE * 0.4);
      const tone = new Float32Array(len);
      for (let i = 0; i < len; i += 1) {
        tone[i] = Math.sin((2 * Math.PI * 220 * i) / DEFAULT_SAMPLE_RATE) * 0.4;
      }
      await writeFile(shortLoopWav, encodeStereoWav(tone, tone, DEFAULT_SAMPLE_RATE));
    });

    afterAll(async () => {
      await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    });

    it("decodes a short user WAV via FFmpeg and loops it cleanly to target duration", async () => {
      const targetSamples = DEFAULT_SAMPLE_RATE * 2; // 2.0s (5x loop of 0.4s clip)
      const looped = await decodeAndLoopBgmFile(shortLoopWav, targetSamples, DEFAULT_SAMPLE_RATE);

      expect(looped.left.length).toBe(targetSamples);
      expect(looped.right.length).toBe(targetSamples);
      // Verify energy is present in both the first cycle and the 4th looped cycle
      expect(rmsRange(looped.left, 0, Math.round(0.3 * DEFAULT_SAMPLE_RATE))).toBeGreaterThan(0.15);
      expect(
        rmsRange(
          looped.left,
          Math.round(1.5 * DEFAULT_SAMPLE_RATE),
          Math.round(1.8 * DEFAULT_SAMPLE_RATE),
        ),
      ).toBeGreaterThan(0.15);
    });

    it("mixes --bgm auto and --bgm file into buildStudioAudioTrack output", async () => {
      const telemetry = parseTelemetry({
        version: SCHEMA_VERSION,
        capture: {
          url: "http://localhost:3000",
          viewportWidth: 1280,
          viewportHeight: 720,
          deviceScaleFactor: 2,
          fps: 60,
          durationMs: 1400,
          rawVideoFile: "raw.mp4",
          recordingStartEpochMs: 1_798_325_100_000,
        },
        scenes: [{ id: "s1", title: "Demo", startMs: 0, endMs: 1400 }],
        events: [{ type: "click", tMs: 600, x: 640, y: 360, button: "left" }],
      });

      const autoPath = path.join(tmpDir, "mix-auto.wav");
      const autoRes = await buildStudioAudioTrack({
        telemetry,
        outputPath: autoPath,
        config: {
          audio: "sfx",
          bgm: { mode: "auto", volume: 0.3, duckDb: -6 },
        },
      });
      expect(autoRes.bgmMode).toBe("auto");
      const autoPcm = parseWavPcm(await readFile(autoPath));
      // Ambient bed is audible during otherwise silent gap (400ms..500ms)
      expect(
        rmsRange(
          autoPcm.left,
          Math.round(0.4 * DEFAULT_SAMPLE_RATE),
          Math.round(0.5 * DEFAULT_SAMPLE_RATE),
        ),
      ).toBeGreaterThan(0.01);

      const filePath = path.join(tmpDir, "mix-file.wav");
      const fileRes = await buildStudioAudioTrack({
        telemetry,
        outputPath: filePath,
        config: {
          audio: "sfx",
          bgm: { mode: "file", path: shortLoopWav, volume: 0.25, duckDb: -6 },
        },
      });
      expect(fileRes.bgmMode).toBe("file");
      const filePcm = parseWavPcm(await readFile(filePath));
      expect(
        rmsRange(
          filePcm.left,
          Math.round(0.8 * DEFAULT_SAMPLE_RATE),
          Math.round(1.0 * DEFAULT_SAMPLE_RATE),
        ),
      ).toBeGreaterThan(0.03);
    });
  });
});
