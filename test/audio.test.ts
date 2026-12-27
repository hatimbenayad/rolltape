import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_SAMPLE_RATE,
  buildStudioAudioTrack,
  encodeStereoWav,
  parseWavPcm,
  synthesizeKeystroke,
  synthesizeMouseClick,
  synthesizeZoomWhoosh,
} from "../src/audio/index.js";
import type { TtsProvider } from "../src/audio/index.js";
import { probeMedia } from "../src/record/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import { renderStudioVideo } from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

const sampleTelemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1280,
    viewportHeight: 720,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 1200,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [
    {
      id: "scene-1",
      title: "Overview",
      caption: "Tactile studio audio.",
      narration: "Tactile studio audio.",
      startMs: 0,
      endMs: 1200,
    },
  ],
  events: [
    { type: "scene", tMs: 0, sceneId: "scene-1" },
    { type: "click", tMs: 300, x: 320, y: 240, button: "left", zoomHint: 1.6 },
    { type: "key", tMs: 550, key: "A", display: "A", modifiers: [], isTyping: true },
    { type: "key", tMs: 620, key: "Enter", display: "↵", modifiers: [], isTyping: false },
  ],
});

describe("U07 procedural SFX synthesizer & WAV encoder", () => {
  it("generates deterministic, non-silent, headroom-safe SFX buffers", () => {
    const clickA = synthesizeMouseClick();
    const clickB = synthesizeMouseClick();
    expect(clickA).toEqual(clickB);
    expect(clickA.length).toBeGreaterThan(500);

    const key = synthesizeKeystroke(DEFAULT_SAMPLE_RATE, 42, false);
    const shortcut = synthesizeKeystroke(DEFAULT_SAMPLE_RATE, 42, true);
    expect(shortcut.length).toBeGreaterThan(key.length);

    const whooshIn = synthesizeZoomWhoosh(DEFAULT_SAMPLE_RATE, "in");
    const whooshOut = synthesizeZoomWhoosh(DEFAULT_SAMPLE_RATE, "out");
    expect(whooshIn.length).toBe(whooshOut.length);

    // Encode extreme overloaded samples and confirm soft limiter prevents clipping
    const hot = new Float32Array(256).fill(10.0);
    const wav = encodeStereoWav(hot, hot, DEFAULT_SAMPLE_RATE);
    expect(wav.toString("ascii", 0, 4)).toBe("RIFF");
    expect(wav.toString("ascii", 8, 12)).toBe("WAVE");

    const decoded = parseWavPcm(wav);
    expect(decoded.sampleRate).toBe(DEFAULT_SAMPLE_RATE);
    expect(decoded.numChannels).toBe(2);
    for (let i = 0; i < decoded.left.length; i += 1) {
      expect(Math.abs(decoded.left[i]!)).toBeLessThanOrEqual(0.95);
    }
  });
});

describe("U07 audio timeline mixer, TTS fallback & Remotion audio muxing", () => {
  let tmpDir: string;
  let syntheticRawMp4: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u07-"));
    syntheticRawMp4 = path.join(tmpDir, "raw.mp4");
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=1280x720:rate=60:duration=1.2",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "15",
        syntheticRawMp4,
      ],
      { timeout: 30_000 },
    );
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("skips WAV creation when audio mode is off", async () => {
    const res = await buildStudioAudioTrack({
      telemetry: sampleTelemetry,
      outputPath: path.join(tmpDir, "off.wav"),
      config: { audio: "off" },
    });
    expect(res.audioPath).toBeUndefined();
    expect(res.sfxCounts).toEqual({
      clicks: 0,
      keys: 0,
      whooshes: 0,
      transitions: 0,
      titlePops: 0,
    });
  });

  it("aligns click, keystroke, and zoom-whoosh energy to exact telemetry timestamps", async () => {
    const wavPath = path.join(tmpDir, "sfx-mix.wav");
    const mix = await buildStudioAudioTrack({
      telemetry: sampleTelemetry,
      outputPath: wavPath,
      config: { audio: "sfx" },
    });

    expect(mix.audioPath).toBe(wavPath);
    expect(mix.sfxCounts.clicks).toBe(1);
    expect(mix.sfxCounts.keys).toBe(2);
    expect(mix.sfxCounts.whooshes).toBeGreaterThanOrEqual(1);

    const decoded = parseWavPcm(await readFile(wavPath));
    // Verify energy right at click timestamp (300ms) is non-zero
    const clickStartSample = Math.round(0.3 * DEFAULT_SAMPLE_RATE);
    let clickPeak = 0;
    for (let i = clickStartSample; i < clickStartSample + 1000; i += 1) {
      clickPeak = Math.max(clickPeak, Math.abs(decoded.left[i] ?? 0));
    }
    expect(clickPeak).toBeGreaterThan(0.05);

    // Verify silence at 50ms before any event
    const silentSample = Math.round(0.05 * DEFAULT_SAMPLE_RATE);
    expect(Math.abs(decoded.left[silentSample] ?? 0)).toBeLessThan(0.001);
  });

  it("supports pluggable TTS provider and gracefully falls back when binary is unavailable", async () => {
    const missingProvider: TtsProvider = {
      name: "kokoro",
      isAvailable: async () => false,
      synthesizeScene: async () => {
        throw new Error("Should not run");
      },
    };
    const fallbackMix = await buildStudioAudioTrack({
      telemetry: sampleTelemetry,
      outputPath: path.join(tmpDir, "tts-fallback.wav"),
      config: { audio: "tts", ttsProvider: "kokoro" },
      ttsProviderOverride: missingProvider,
    });
    expect(fallbackMix.narrationClips).toBe(0);
    expect(fallbackMix.fallbackReason).toContain("not installed");

    const mockProvider: TtsProvider = {
      name: "edge-tts",
      isAvailable: async () => true,
      synthesizeScene: async ({ outputWavPath }) => {
        const tone = new Float32Array(DEFAULT_SAMPLE_RATE * 0.25);
        for (let i = 0; i < tone.length; i += 1) {
          tone[i] = Math.sin((2 * Math.PI * 440 * i) / DEFAULT_SAMPLE_RATE) * 0.3;
        }
        await writeFile(outputWavPath, encodeStereoWav(tone, tone, DEFAULT_SAMPLE_RATE));
      },
    };
    const ttsMix = await buildStudioAudioTrack({
      telemetry: sampleTelemetry,
      outputPath: path.join(tmpDir, "tts-ok.wav"),
      config: { audio: "tts", ttsProvider: "edge-tts" },
      ttsProviderOverride: mockProvider,
    });
    expect(ttsMix.narrationClips).toBe(1);
    expect(ttsMix.fallbackReason).toBeUndefined();
  });

  it("muxes procedural SFX WAV into Remotion MP4 output with valid audio stream", async () => {
    const wavPath = path.join(tmpDir, "mux-sfx.wav");
    await buildStudioAudioTrack({
      telemetry: sampleTelemetry,
      outputPath: wavPath,
      config: { audio: "sfx" },
    });

    const outMp4 = path.join(tmpDir, "demo-with-audio.mp4");
    const rendered = await renderStudioVideo({
      rawVideoPath: syntheticRawMp4,
      telemetry: sampleTelemetry,
      audioPath: wavPath,
      outputPath: outMp4,
      config: { preset: "1:1", theme: "slate", fps: 15, audio: "sfx" },
    });

    const probe = await probeMedia(rendered.outputPath);
    expect(probe.codec).toBe("h264");
    expect(probe.hasAudio).toBe(true);
  }, 120_000);
});
