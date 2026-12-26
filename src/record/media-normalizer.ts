import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { RecordingError } from "./types.js";
import type { MediaProbeResult } from "./types.js";

const execFileAsync = promisify(execFile);

export async function checkFfmpegAvailable(): Promise<{
  available: boolean;
  ffmpegVersion?: string;
  ffprobeAvailable: boolean;
}> {
  let ffmpegVersion: string | undefined;
  let ffprobeAvailable = false;

  try {
    const { stdout } = await execFileAsync("ffmpeg", ["-version"], { timeout: 5000 });
    ffmpegVersion = stdout.split(/\r?\n/)[0]?.trim();
  } catch {
    return { available: false, ffprobeAvailable: false };
  }

  try {
    await execFileAsync("ffprobe", ["-version"], { timeout: 5000 });
    ffprobeAvailable = true;
  } catch {
    ffprobeAvailable = false;
  }

  return {
    available: Boolean(ffmpegVersion) && ffprobeAvailable,
    ffmpegVersion,
    ffprobeAvailable,
  };
}

function parseFrameRate(rawRate?: string): number {
  if (!rawRate) return 60;
  const parts = rawRate.split("/");
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return Math.round((num / den) * 100) / 100;
    }
  }
  const single = Number(rawRate);
  return Number.isFinite(single) && single > 0 ? single : 60;
}

interface FfprobeStream {
  codec_type?: string;
  codec_name?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  duration?: string;
}

interface FfprobeOutput {
  streams?: FfprobeStream[];
  format?: {
    duration?: string;
  };
}

export async function probeMedia(videoPath: string): Promise<MediaProbeResult> {
  try {
    const { stdout } = await execFileAsync(
      "ffprobe",
      [
        "-v",
        "error",
        "-print_format",
        "json",
        "-show_format",
        "-show_streams",
        videoPath,
      ],
      { timeout: 15_000 },
    );

    const parsed = JSON.parse(stdout) as FfprobeOutput;
    const streams = parsed.streams ?? [];
    const videoStream = streams.find((s) => s.codec_type === "video");
    const audioStream = streams.find((s) => s.codec_type === "audio");

    if (!videoStream) {
      throw new Error(`No video stream found in ${videoPath}`);
    }

    const durationSec = Number(parsed.format?.duration ?? videoStream.duration ?? 0);
    const fps = parseFrameRate(videoStream.avg_frame_rate || videoStream.r_frame_rate);

    return {
      width: videoStream.width ?? 0,
      height: videoStream.height ?? 0,
      fps,
      durationMs: Math.max(0, Math.round(durationSec * 1000)),
      codec: videoStream.codec_name ?? "unknown",
      hasAudio: Boolean(audioStream),
    };
  } catch (err) {
    throw new RecordingError(
      "NORMALIZE_FAILED",
      `Failed to probe media file ${videoPath}: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }
}

export async function normalizeVideoToCfr60(params: {
  inputPath: string;
  outputPath: string;
  fps?: number;
  trimStartSec?: number;
}): Promise<MediaProbeResult> {
  const fps = params.fps ?? 60;
  let safeTrimSec = Math.max(0, params.trimStartSec ?? 0);

  // Guard against trimming past the actual input clip duration
  try {
    const rawProbe = await probeMedia(params.inputPath);
    if (rawProbe.durationMs > 0 && safeTrimSec * 1000 >= rawProbe.durationMs - 250) {
      safeTrimSec = 0;
    }
  } catch {
    safeTrimSec = 0;
  }

  const args: string[] = ["-y"];
  if (safeTrimSec > 0.02) {
    args.push("-ss", safeTrimSec.toFixed(3));
  }
  args.push(
    "-i",
    params.inputPath,
    "-vf",
    "scale=trunc(iw/2)*2:trunc(ih/2)*2",
    "-r",
    String(fps),
    "-fps_mode",
    "cfr",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "18",
    "-g",
    "15",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-an",
    params.outputPath,
  );

  try {
    await execFileAsync("ffmpeg", args, { timeout: 120_000 });
  } catch (err) {
    throw new RecordingError(
      "NORMALIZE_FAILED",
      `FFmpeg failed normalizing capture to ${fps}fps CFR MP4: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  }

  return probeMedia(params.outputPath);
}
