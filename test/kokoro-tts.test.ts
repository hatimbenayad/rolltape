import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_SAMPLE_RATE,
  KokoroTtsProvider,
  buildStudioAudioTrack,
  encodeStereoWav,
  parseWavPcm,
} from "../src/audio/index.js";
import type { KokoroRuntime } from "../src/audio/index.js";
import { buildRenderConfigFromFlags } from "../src/cli/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

describe("U36 Native kokoro-js Voiceover, Voice-Driven Pacing & --voice Flags", () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u36-"));
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("auto-enables audio=tts and ttsProvider=kokoro when --voice is provided", () => {
    const cfg = buildRenderConfigFromFlags({
      style: "launch",
      voice: "af_heart",
      voiceSpeed: "1.1",
    });
    expect(cfg.audio).toBe("tts");
    expect(cfg.ttsProvider).toBe("kokoro");
    expect(cfg.voice).toBe("af_heart");
    expect(cfg.voiceSpeed).toBe(1.1);

    // Explicit --profile product-hunt + --voice still promotes audio to tts
    const profCfg = buildRenderConfigFromFlags({
      profile: "product-hunt",
      voice: "am_michael",
    });
    expect(profCfg.voice).toBe("am_michael");
    expect(profCfg.ttsProvider).toBe("kokoro");

    expect(() =>
      buildRenderConfigFromFlags({ voice: "af_heart", voiceSpeed: "fast" }),
    ).toThrow();
  });

  it("caches KokoroRuntime across scenes and expands interstitial scene duration to fit spoken narration", async () => {
    let loaderCalls = 0;
    const seenVoices: string[] = [];
    const seenSpeeds: number[] = [];

    const mockRuntime: KokoroRuntime = {
      generate: async (_text, opts) => {
        seenVoices.push(opts?.voice ?? "");
        seenSpeeds.push(opts?.speed ?? 0);
        // Generate a 1.6s 24kHz mono-equivalent WAV clip (longer than the 900ms hook title!)
        const sr = 24_000;
        const len = Math.round(sr * 1.6);
        const tone = new Float32Array(len);
        for (let i = 0; i < len; i += 1) {
          tone[i] = Math.sin((2 * Math.PI * 330 * i) / sr) * 0.35;
        }
        return {
          save: async (filePath: string) => {
            await writeFile(filePath, encodeStereoWav(tone, tone, sr));
          },
        };
      },
    };

    const provider = new KokoroTtsProvider({
      runtimeLoader: async () => {
        loaderCalls += 1;
        return mockRuntime;
      },
    });
    expect(await provider.isAvailable()).toBe(true);

    const telemetry = parseTelemetry({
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
          id: "scene-0-hook",
          kind: "title",
          title: "Build in a weekend.",
          narration: "Build in a weekend. Scale to millions.",
          durationMs: 900,
          startMs: 0,
          endMs: 0,
        },
        {
          id: "scene-1-main",
          kind: "recording",
          title: "Postgres",
          narration: "Instant APIs on Postgres.",
          startMs: 0,
          endMs: 1200,
        },
      ],
      events: [{ type: "click", tMs: 400, x: 640, y: 360, button: "left" }],
    });

    const wavPath = path.join(tmpDir, "voiced-mix.wav");
    const mix = await buildStudioAudioTrack({
      telemetry,
      outputPath: wavPath,
      config: {
        audio: "tts",
        ttsProvider: "kokoro",
        voice: "af_heart",
        voiceSpeed: 1.08,
        bgm: { mode: "auto", volume: 0.24, duckDb: -6 },
      },
      ttsProviderOverride: provider,
    });

    expect(loaderCalls).toBe(1); // cached across both scenes
    expect(seenVoices).toEqual(["af_heart", "af_heart"]);
    expect(seenSpeeds).toEqual([1.08, 1.08]);
    expect(mix.narrationClips).toBe(2);
    expect(mix.adjustedTelemetry).toBeDefined();
    // 1600ms speech + 300ms breath pad => expanded from 900ms to 1900ms
    expect(mix.adjustedTelemetry!.scenes[0]!.durationMs).toBeGreaterThanOrEqual(1850);
    // Total output duration reflects the expanded hook + 1200ms recording
    expect(mix.durationMs).toBeGreaterThanOrEqual(3050);

    const decoded = parseWavPcm(await readFile(wavPath));
    expect(decoded.sampleRate).toBe(DEFAULT_SAMPLE_RATE);
    expect(decoded.left.length).toBeGreaterThan(DEFAULT_SAMPLE_RATE * 3);

    // Regression invariant (#89): short recording scene (1200ms) with 1600ms speech MUST expand
    // and NEVER overlap with neighboring voice clips.
    expect(mix.adjustedTelemetry!.scenes[1]!.durationMs).toBeGreaterThanOrEqual(1900);
    expect(mix.voiceSpans).toHaveLength(2);
    expect(mix.voiceSpans![1]!.startMs).toBeGreaterThanOrEqual(mix.voiceSpans![0]!.endMs + 200);
  });

  it("enforces strict non-overlap across back-to-back short recording, stat, and outro narrated scenes", async () => {
    const provider = new KokoroTtsProvider({
      runtimeLoader: async () => ({
        generate: async () => {
          const sr = 24_000;
          const len = Math.round(sr * 2.1); // 2.1s spoken line per scene
          const tone = new Float32Array(len).fill(0.2);
          return {
            save: async (filePath: string) => {
              await writeFile(filePath, encodeStereoWav(tone, tone, sr));
            },
          };
        },
      }),
    });

    const telemetry = parseTelemetry({
      version: SCHEMA_VERSION,
      capture: {
        url: "https://example.com",
        viewportWidth: 1280,
        viewportHeight: 720,
        deviceScaleFactor: 2,
        fps: 60,
        durationMs: 1000,
        rawVideoFile: "raw.mp4",
        recordingStartEpochMs: 1_798_325_100_000,
      },
      scenes: [
        {
          id: "s-rec",
          kind: "recording",
          title: "Short Rec",
          narration: "A longer voiceover line than the one second clip.",
          startMs: 0,
          endMs: 1000,
        },
        {
          id: "s-stat",
          kind: "stat",
          title: "Stats",
          durationMs: 1000,
          narration: "Over one hundred thousand stars on GitHub.",
          stat: { value: 100000, suffix: "+", label: "Stars" },
          startMs: 1000,
          endMs: 1000,
        },
        {
          id: "s-outro",
          kind: "cta-click",
          title: "CTA",
          durationMs: 1000,
          narration: "Try it today for free.",
          startMs: 1000,
          endMs: 1000,
        },
      ],
      events: [],
    });

    const mix = await buildStudioAudioTrack({
      telemetry,
      outputPath: path.join(tmpDir, "no-overlap.wav"),
      config: { audio: "tts", ttsProvider: "kokoro", bgm: { mode: "auto", volume: 0.2, duckDb: -6 } },
      ttsProviderOverride: provider,
    });

    expect(mix.voiceSpans).toHaveLength(3);
    for (let i = 1; i < mix.voiceSpans!.length; i += 1) {
      const prev = mix.voiceSpans![i - 1]!;
      const curr = mix.voiceSpans![i]!;
      expect(curr.startMs).toBeGreaterThanOrEqual(prev.endMs + 200);
    }
    expect(mix.adjustedTelemetry!.scenes.every((s) => (s.durationMs ?? 0) >= 2400)).toBe(true);
  });
});
