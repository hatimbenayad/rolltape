import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { TtsProviderName } from "../schema/index.js";
import { DEFAULT_SAMPLE_RATE } from "./wav-writer.js";

const execFileAsync = promisify(execFile);

export const DEFAULT_KOKORO_MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
export const DEFAULT_KOKORO_VOICE = "af_heart";

export interface TtsSynthesizeParams {
  text: string;
  outputWavPath: string;
  voice?: string;
  speed?: number;
}

export interface TtsProvider {
  readonly name: TtsProviderName;
  isAvailable(): Promise<boolean>;
  synthesizeScene(params: TtsSynthesizeParams): Promise<void>;
}

export interface KokoroGeneratedAudio {
  save(filePath: string): Promise<void>;
}

export interface KokoroRuntime {
  generate(
    text: string,
    options?: { voice?: string; speed?: number },
  ): Promise<KokoroGeneratedAudio>;
}

let cachedKokoroRuntimePromise: Promise<KokoroRuntime> | undefined;

async function tryImportKokoroJs(): Promise<
  | {
      KokoroTTS: {
        from_pretrained(
          modelId: string,
          opts?: { dtype?: string; device?: string | null },
        ): Promise<KokoroRuntime>;
      };
    }
  | undefined
> {
  try {
    const modName = "kokoro-js";
    const mod = (await import(modName)) as {
      KokoroTTS?: {
        from_pretrained(
          modelId: string,
          opts?: { dtype?: string; device?: string | null },
        ): Promise<KokoroRuntime>;
      };
    };
    if (mod.KokoroTTS && typeof mod.KokoroTTS.from_pretrained === "function") {
      return { KokoroTTS: mod.KokoroTTS };
    }
    return undefined;
  } catch {
    return undefined;
  }
}

async function getDefaultKokoroRuntime(): Promise<KokoroRuntime | undefined> {
  const pkg = await tryImportKokoroJs();
  if (!pkg) return undefined;

  if (!cachedKokoroRuntimePromise) {
    cachedKokoroRuntimePromise = pkg.KokoroTTS.from_pretrained(DEFAULT_KOKORO_MODEL_ID, {
      dtype: "q8",
      device: "cpu",
    }).catch((err) => {
      cachedKokoroRuntimePromise = undefined;
      throw err;
    });
  }
  return cachedKokoroRuntimePromise;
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
  private readonly runtimeLoader?: () => Promise<KokoroRuntime>;
  private instancePromise?: Promise<KokoroRuntime>;

  constructor(options?: { runtimeLoader?: () => Promise<KokoroRuntime> }) {
    this.runtimeLoader = options?.runtimeLoader;
  }

  public async isAvailable(): Promise<boolean> {
    if (this.runtimeLoader) return true;
    const jsPkg = await tryImportKokoroJs();
    if (jsPkg) return true;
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
    const voice = params.voice ?? DEFAULT_KOKORO_VOICE;
    const speed = params.speed ?? 1.05;

    try {
      let runtime: KokoroRuntime | undefined;
      if (this.runtimeLoader) {
        if (!this.instancePromise) {
          this.instancePromise = this.runtimeLoader();
        }
        runtime = await this.instancePromise;
      } else {
        runtime = await getDefaultKokoroRuntime();
      }

      if (runtime) {
        const generated = await runtime.generate(params.text, { voice, speed });
        await generated.save(tmpWav);
        await normalizeAudioTo48kStereoWav(tmpWav, params.outputWavPath);
        return;
      }

      // Fallback to external kokoro-tts CLI if kokoro-js is not installed
      await execFileAsync(
        "kokoro-tts",
        ["--text", params.text, "--voice", voice, "--output", tmpWav],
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
