import { existsSync } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { chromium } from "playwright";
import { computeMotionTimeline } from "../motion/index.js";
import { probeMedia } from "../record/index.js";
import { parseRenderConfig, parseTelemetry } from "../schema/index.js";
import { encodePaletteGif } from "./gif-encoder.js";
import { startLocalMediaServer } from "./media-server.js";
import { RENDER_PRESETS } from "./presets.js";
import { StudioRenderError } from "./types.js";
import type {
  RenderStillOptions,
  RenderStillResult,
  RenderVideoOptions,
  RenderVideoResult,
  RollTapeCompositionProps,
} from "./types.js";

const COMPOSITION_ID = "RollTapeDemo";
let cachedBundleUrl: string | undefined;

export function formatWindowUrlDisplay(rawUrl: string, customOverride?: string): string {
  if (customOverride && customOverride.trim().length > 0) {
    return customOverride.trim();
  }
  try {
    const parsed = new URL(rawUrl);
    const suffix = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "";
    return `${parsed.host}${suffix}`;
  } catch {
    return rawUrl;
  }
}

export function resolveRemotionEntryPoint(): string {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(currentDir, "remotion-entry.tsx"),
    path.resolve(currentDir, "../src/studio/remotion-entry.tsx"),
    path.resolve(currentDir, "../../src/studio/remotion-entry.tsx"),
  ];
  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return candidate;
    }
  }
  throw new StudioRenderError(
    `Could not locate Remotion entry point (searched: ${candidates.join(", ")}).`,
  );
}

function resolveBrowserExecutable(): string | undefined {
  try {
    const exe = chromium.executablePath();
    if (exe && existsSync(exe)) {
      return exe;
    }
  } catch {
    // Fallback to Remotion's default browser resolution
  }
  return undefined;
}

async function getStudioBundleUrl(): Promise<string> {
  if (cachedBundleUrl && existsSync(cachedBundleUrl)) {
    return cachedBundleUrl;
  }
  const entryPoint = resolveRemotionEntryPoint();
  const bundleLocation = await bundle({
    entryPoint,
    webpackOverride: (config) => ({
      ...config,
      resolve: {
        ...config.resolve,
        extensionAlias: {
          ".js": [".ts", ".tsx", ".js"],
          ".mjs": [".mts", ".mjs"],
        },
      },
    }),
  });
  cachedBundleUrl = bundleLocation;
  return bundleLocation;
}

export async function renderStudioVideo(
  options: RenderVideoOptions,
): Promise<RenderVideoResult> {
  const telemetry = parseTelemetry(options.telemetry);
  const presetChoice = options.config?.preset ?? "16:9";
  const presetSpec = RENDER_PRESETS[presetChoice];
  const config = parseRenderConfig({
    ...options.config,
    preset: presetChoice,
    fps: options.config?.fps ?? presetSpec.fps,
  });

  const timeline = computeMotionTimeline(telemetry, config);
  const outputPath = path.resolve(options.outputPath);
  await mkdir(path.dirname(outputPath), { recursive: true });

  const mediaServer = await startLocalMediaServer();
  const tempMp4Path = presetSpec.isGif
    ? path.join(os.tmpdir(), `rolltape-gif-src-${Date.now()}.mp4`)
    : outputPath;

  try {
    const videoUrl = mediaServer.registerFile("/raw.mp4", options.rawVideoPath);
    const audioUrl =
      options.audioPath && existsSync(options.audioPath)
        ? mediaServer.registerFile("/mix.wav", options.audioPath)
        : undefined;

    const inputProps: RollTapeCompositionProps = {
      videoUrl,
      audioUrl,
      telemetry,
      config,
      timeline,
      windowUrlDisplay: formatWindowUrlDisplay(telemetry.capture.url, config.windowUrl),
    };

    const serveUrl = await getStudioBundleUrl();
    const browserExecutable = resolveBrowserExecutable();

    const composition = await selectComposition({
      serveUrl,
      id: COMPOSITION_ID,
      inputProps: inputProps as unknown as Record<string, unknown>,
      browserExecutable,
    });

    await renderMedia({
      composition,
      serveUrl,
      codec: "h264",
      pixelFormat: "yuv420p",
      outputLocation: tempMp4Path,
      inputProps: inputProps as unknown as Record<string, unknown>,
      browserExecutable,
      concurrency: options.concurrency,
      muted: !audioUrl,
      onProgress: options.onProgress
        ? ({ progress }) => options.onProgress?.(progress)
        : undefined,
    });

    if (presetSpec.isGif) {
      await encodePaletteGif({
        inputVideoPath: tempMp4Path,
        outputGifPath: outputPath,
        fps: presetSpec.gifFps,
        width: presetSpec.gifWidth,
      });
    }

    const fileStats = await stat(outputPath);
    const probe = presetSpec.isGif ? undefined : await probeMedia(outputPath);

    return {
      outputPath,
      preset: config.preset,
      theme: config.theme,
      width: presetSpec.width,
      height: presetSpec.height,
      fps: presetSpec.isGif ? presetSpec.gifFps : config.fps,
      durationMs: timeline.durationMs,
      fileSizeBytes: fileStats.size,
      probe,
    };
  } catch (err) {
    if (err instanceof StudioRenderError) {
      throw err;
    }
    throw new StudioRenderError(
      `Remotion studio render failed: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  } finally {
    await mediaServer.close().catch(() => {});
    if (presetSpec.isGif) {
      await rm(tempMp4Path, { force: true }).catch(() => {});
    }
  }
}

export async function renderStudioStill(
  options: RenderStillOptions,
): Promise<RenderStillResult> {
  const telemetry = parseTelemetry(options.telemetry);
  const presetChoice = options.config?.preset ?? "16:9";
  const presetSpec = RENDER_PRESETS[presetChoice];
  const config = parseRenderConfig({
    ...options.config,
    preset: presetChoice,
    fps: options.config?.fps ?? presetSpec.fps,
  });

  const timeline = computeMotionTimeline(telemetry, config);
  const requestedFrame =
    options.frame !== undefined
      ? options.frame
      : Math.round(((options.timestampMs ?? 0) / 1000) * timeline.fps);
  const clampedFrame = Math.max(0, Math.min(requestedFrame, timeline.totalFrames - 1));
  const frameState = timeline.frames[clampedFrame]!;

  const outputPath = path.resolve(options.outputPath);
  await mkdir(path.dirname(outputPath), { recursive: true });

  const mediaServer = await startLocalMediaServer();
  try {
    const videoUrl = mediaServer.registerFile("/raw.mp4", options.rawVideoPath);
    const inputProps: RollTapeCompositionProps = {
      videoUrl,
      telemetry,
      config,
      timeline,
      windowUrlDisplay: formatWindowUrlDisplay(telemetry.capture.url, config.windowUrl),
    };

    const serveUrl = await getStudioBundleUrl();
    const browserExecutable = resolveBrowserExecutable();

    const composition = await selectComposition({
      serveUrl,
      id: COMPOSITION_ID,
      inputProps: inputProps as unknown as Record<string, unknown>,
      browserExecutable,
    });

    await renderStill({
      composition,
      serveUrl,
      frame: clampedFrame,
      output: outputPath,
      imageFormat: "png",
      inputProps: inputProps as unknown as Record<string, unknown>,
      browserExecutable,
    });

    return {
      outputPath,
      width: presetSpec.width,
      height: presetSpec.height,
      frame: clampedFrame,
      tMs: frameState.tMs,
      sceneKind: frameState.scene.kind,
      sceneLayout: frameState.scene.layout,
      cameraScale: frameState.camera.scale,
      camera3d: frameState.camera3d,
      spotlightActive: frameState.spotlight.active,
      cursor: {
        x: frameState.cursor.x,
        y: frameState.cursor.y,
        visible: frameState.cursor.visible,
      },
    };
  } catch (err) {
    if (err instanceof StudioRenderError) {
      throw err;
    }
    throw new StudioRenderError(
      `Remotion still frame render failed: ${err instanceof Error ? err.message : String(err)}`,
      err,
    );
  } finally {
    await mediaServer.close().catch(() => {});
  }
}
