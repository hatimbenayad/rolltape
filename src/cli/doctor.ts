import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { EdgeTtsProvider, KokoroTtsProvider } from "../audio/index.js";
import { checkFfmpegAvailable } from "../record/index.js";

export interface DoctorCheck {
  name: string;
  required: boolean;
  ok: boolean;
  detail: string;
  fixHint?: string;
}

export interface DoctorReport {
  ok: boolean;
  checks: DoctorCheck[];
}

export async function runDoctor(): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];

  // 1. Node.js >= 22
  const nodeVersion = process.versions.node;
  const major = Number.parseInt(nodeVersion.split(".")[0] ?? "0", 10);
  checks.push({
    name: "node",
    required: true,
    ok: major >= 22,
    detail: `v${nodeVersion}`,
    fixHint: major >= 22 ? undefined : "Upgrade Node.js to v22.0.0 or newer.",
  });

  // 2. Playwright Chromium binary
  let chromiumPath = "";
  let chromiumOk = false;
  try {
    chromiumPath = chromium.executablePath();
    chromiumOk = Boolean(chromiumPath) && existsSync(chromiumPath);
  } catch {
    chromiumOk = false;
  }
  checks.push({
    name: "playwright-chromium",
    required: true,
    ok: chromiumOk,
    detail: chromiumOk ? chromiumPath : "Not installed",
    fixHint: chromiumOk ? undefined : "Run: npx playwright install chromium",
  });

  // 3. FFmpeg + ffprobe
  const ffmpeg = await checkFfmpegAvailable();
  checks.push({
    name: "ffmpeg",
    required: true,
    ok: ffmpeg.available,
    detail: ffmpeg.available
      ? (ffmpeg.ffmpegVersion ?? "Available")
      : ffmpeg.ffmpegVersion
        ? "ffmpeg found, but ffprobe missing"
        : "Not found on PATH",
    fixHint: ffmpeg.available
      ? undefined
      : "Install FFmpeg (macOS: brew install ffmpeg, Windows: winget install Gyan.FFmpeg, Linux: apt install ffmpeg).",
  });

  // 4. Optional local TTS providers
  const [edgeOk, kokoroOk] = await Promise.all([
    new EdgeTtsProvider().isAvailable(),
    new KokoroTtsProvider().isAvailable(),
  ]);
  checks.push({
    name: "tts-optional",
    required: false,
    ok: edgeOk || kokoroOk,
    detail:
      edgeOk || kokoroOk
        ? [edgeOk ? "edge-tts" : "", kokoroOk ? "kokoro-tts" : ""].filter(Boolean).join(", ")
        : "None installed (optional — silent/captions + procedural SFX work out of the box)",
  });

  const ok = checks.filter((c) => c.required).every((c) => c.ok);
  return { ok, checks };
}
