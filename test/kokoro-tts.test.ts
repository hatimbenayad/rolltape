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
  });
});
