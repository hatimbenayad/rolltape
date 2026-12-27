import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { TtsProviderName } from "../schema/index.js";
import { DEFAULT_SAMPLE_RATE } from "./wav-writer.js";

const execFileAsync = promisify(execFile);

export interface TtsSynthesizeParams {
  text: string;
  outputWavPath: string;
  voice?: string;
}

export interface TtsProvider {
  readonly name: TtsProviderName;
  isAvailable(): Promise<boolean>;
  synthesizeScene(params: TtsSynthesizeParams): Promise<void>;
}

async function normalizeAudioTo48kStereoWav(inputPath: string, outputWavPath: string): Promise<void> {
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-i",
      inputPath,
      "-ar",
      String(DEFAULT_SAMPLE_RATE),
      "-ac",
      "2",
      "-c:a",
      "pcm_s16le",
      outputWavPath,
    ],
    { timeout: 30_000 },
  );
}

export class SilentTtsProvider implements TtsProvider {
  public readonly name = "silent" as const;

  public async isAvailable(): Promise<boolean> {
    return true;
  }

  public async synthesizeScene(_params: TtsSynthesizeParams): Promise<void> {
    // Intentional no-op: silent/captions-only default
  }
}

export class EdgeTtsProvider implements TtsProvider {
  public readonly name = "edge-tts" as const;

  public async isAvailable(): Promise<boolean> {
    try {
      await execFileAsync("edge-tts", ["--version"], { timeout: 4000 });
      return true;
    } catch {
      return false;
    }
  }

  public async synthesizeScene(params: TtsSynthesizeParams): Promise<void> {
    const tmpMp3 = path.join(
      os.tmpdir(),
      `rolltape-edgetts-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.mp3`,
    );
    try {
      await execFileAsync(
        "edge-tts",
        [
          "--voice",
          params.voice ?? "en-US-AndrewNeural",
          "--text",
          params.text,
          "--write-media",
          tmpMp3,
        ],
        { timeout: 30_000 },
      );
      await normalizeAudioTo48kStereoWav(tmpMp3, params.outputWavPath);
    } finally {
      await rm(tmpMp3, { force: true }).catch(() => {});
    }
  }
}

export class KokoroTtsProvider implements TtsProvider {
  public readonly name = "kokoro" as const;

  public async isAvailable(): Promise<boolean> {
    try {
      await execFileAsync("kokoro-tts", ["--help"], { timeout: 4000 });
      return true;
    } catch {
      return false;
    }
  }

  public async synthesizeScene(params: TtsSynthesizeParams): Promise<void> {
    const tmpWav = path.join(
      os.tmpdir(),
      `rolltape-kokoro-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.wav`,
    );
    try {
      await execFileAsync(
        "kokoro-tts",
        [
          "--text",
          params.text,
          "--voice",
          params.voice ?? "af_heart",
          "--output",
          tmpWav,
        ],
        { timeout: 45_000 },
      );
      await normalizeAudioTo48kStereoWav(tmpWav, params.outputWavPath);
    } finally {
      await rm(tmpWav, { force: true }).catch(() => {});
    }
  }
}

export function resolveTtsProvider(
  name: TtsProviderName,
  override?: TtsProvider,
): TtsProvider {
  if (override) return override;
  switch (name) {
    case "edge-tts":
      return new EdgeTtsProvider();
    case "kokoro":
      return new KokoroTtsProvider();
    case "silent":
    default:
      return new SilentTtsProvider();
  }
}
