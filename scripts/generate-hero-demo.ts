import { mkdir, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { startDemoAppServer } from "../fixtures/demo-app/server.js";
import { buildRenderConfigFromFlags } from "../src/cli/index.js";
import { runFullPipeline, runRenderCommand } from "../src/cli/orchestrator.js";
import { parseTelemetry } from "../src/schema/index.js";
import { renderStudioStill } from "../src/studio/index.js";

async function main(): Promise<void> {
  const server = await startDemoAppServer();
  const workDir = path.join(os.tmpdir(), `rolltape-hero-${Date.now()}`);
  const assetsDir = path.resolve("assets");
  await mkdir(assetsDir, { recursive: true });

  const heroGifPath = path.join(assetsDir, "hero-demo.gif");
  const heroPreviewPath = path.join(assetsDir, "hero-preview.png");
  const mp4OutPath = process.env.ROLLTAPE_HERO_MP4_OUT
    ? path.resolve(process.env.ROLLTAPE_HERO_MP4_OUT)
    : undefined;

  const launchBase = buildRenderConfigFromFlags({
    style: "launch",
    pacing: "launch",
    theme: "apple-clean",
    windowFrame: "macos-light",
    brand: "PulseBoard",
    brandBadge: "v0.2",
    brandPosition: "top-left",
    windowUrl: "pulseboard.local:3000",
  });

  try {
    // 1. Self-record PulseBoard end-to-end in Launch Mode and export 2-pass palette README GIF
    const result = await runFullPipeline({
      url: server.url,
      workDir,
      outPath: heroGifPath,
      config: {
        ...launchBase,
        preset: "gif",
        audio: "off",
      },
    });

    // 2. Render crisp 1920x1080 Launch Mode hero preview frame at first spotlight click
    const telemetry = parseTelemetry(JSON.parse(await readFile(result.telemetryPath, "utf8")));
    const hookDurMs = telemetry.scenes[0]?.kind === "title" ? (telemetry.scenes[0]?.durationMs ?? 1800) : 0;
    const firstClick = telemetry.events.find((e) => e.type === "click");
    const still = await renderStudioStill({
      rawVideoPath: result.rawVideoPath,
      telemetry,
      outputPath: heroPreviewPath,
      timestampMs: hookDurMs + (firstClick ? firstClick.tMs + 130 : 800),
      config: {
        ...launchBase,
        preset: "16:9",
      },
    });

    // 3. Optionally export full 60fps 1920x1080 Launch Mode MP4 with procedural SFX + auto BGM
    let mp4Size = 0;
    if (mp4OutPath) {
      const mp4Res = await runRenderCommand({
        sessionDir: result.sessionDir,
        outPath: mp4OutPath,
        config: {
          ...launchBase,
          preset: "16:9",
          audio: "sfx",
          bgm: { mode: "auto", volume: 0.24, duckDb: -6 },
          fps: 60,
        },
      });
      mp4Size = mp4Res.render.fileSizeBytes;
    }

    const gifStat = await stat(heroGifPath);
    const pngStat = await stat(heroPreviewPath);

    console.log(
      JSON.stringify(
        {
          heroGifPath,
          heroGifBytes: gifStat.size,
          heroPreviewPath,
          heroPreviewBytes: pngStat.size,
          previewSceneKind: still.sceneKind,
          previewSceneLayout: still.sceneLayout,
          previewCameraScale: still.cameraScale,
          previewCamera3dEnabled: still.camera3d.enabled,
          previewSpotlightActive: still.spotlightActive,
          mp4OutPath,
          mp4Size,
          durationMs: result.durationMs,
          scenesCount: result.scenesCount,
          eventsCount: result.eventsCount,
        },
        null,
        2,
      ),
    );
  } finally {
    await server.close();
    await rm(workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 }).catch(
      () => {},
    );
  }
}

void main();
