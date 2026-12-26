import { mkdir, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { startDemoAppServer } from "../fixtures/demo-app/server.js";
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

  try {
    // 1. Self-record PulseBoard end-to-end and export crisp 2-pass palette README GIF
    const result = await runFullPipeline({
      url: server.url,
      workDir,
      outPath: heroGifPath,
      config: {
        preset: "gif",
        theme: "studio-dark",
        windowFrame: "macos-dark",
        audio: "off",
        captions: true,
        keystrokes: true,
        windowUrl: "pulseboard.local:3000",
      },
    });

    // 2. Render crisp 1920x1080 hero preview frame at first click
    const telemetry = parseTelemetry(JSON.parse(await readFile(result.telemetryPath, "utf8")));
    const firstClick = telemetry.events.find((e) => e.type === "click");
    const still = await renderStudioStill({
      rawVideoPath: result.rawVideoPath,
      telemetry,
      outputPath: heroPreviewPath,
      timestampMs: firstClick ? firstClick.tMs + 115 : 1400,
      config: {
        preset: "16:9",
        theme: "studio-dark",
        windowFrame: "macos-dark",
        windowUrl: "pulseboard.local:3000",
      },
    });

    // 3. Optionally export full 60fps 1920x1080 MP4 with procedural SFX
    let mp4Size = 0;
    if (mp4OutPath) {
      const mp4Res = await runRenderCommand({
        sessionDir: result.sessionDir,
        outPath: mp4OutPath,
        config: {
          preset: "16:9",
          theme: "studio-dark",
          windowFrame: "macos-dark",
          audio: "sfx",
          fps: 60,
          windowUrl: "pulseboard.local:3000",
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
          previewCameraScale: still.cameraScale,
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
