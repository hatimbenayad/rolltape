import { execFile } from "node:child_process";
import { rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { StudioRenderError } from "./types.js";

const execFileAsync = promisify(execFile);

export async function encodePaletteGif(params: {
  inputVideoPath: string;
  outputGifPath: string;
  fps?: number;
  width?: number;
}): Promise<void> {
  const fps = params.fps ?? 20;
  const width = params.width ?? 960;
  const palettePath = path.join(
    os.tmpdir(),
    `rolltape-palette-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`,
  );

  try {
    // Pass 1: generate optimal per-video 256-color palette
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        params.inputVideoPath,
        "-vf",
        `fps=${fps},scale=${width}:-1:flags=lanczos,palettegen=stats_mode=diff`,
        palettePath,
      ],
      { timeout: 120_000 },
    );

    // Pass 2: encode GIF using custom palette with Floyd-Steinberg dithering
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-i",
        params.inputVideoPath,
        "-i",
        palettePath,
        "-lavfi",
        `fps=${fps},scale=${width}:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=floyd_steinberg:diff_mode=rectangle`,
        "-loop",
        "0",
        params.outputGifPath,
      ],
      { timeout: 120_000 },
    );
  } catch (err) {
    throw new StudioRenderError(
      `FFmpeg 2-pass palette GIF encoding failed: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  } finally {
    await rm(palettePath, { force: true }).catch(() => {});
  }
}
