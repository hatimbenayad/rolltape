import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDemoAppServer } from "../fixtures/demo-app/server.js";
import type { DemoAppServer } from "../fixtures/demo-app/server.js";
import { runFullPipeline, runRenderCommand } from "../src/cli/orchestrator.js";
import { probeMedia } from "../src/record/index.js";
import { parseTelemetry } from "../src/schema/index.js";
import { renderStudioStill } from "../src/studio/index.js";

describe("U11 Full E2E pipeline regression on bundled PulseBoard demo fixture", () => {
  let demoServer: DemoAppServer;
  let tmpDir: string;

  beforeAll(async () => {
    demoServer = await startDemoAppServer();
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u11-e2e-"));
  });

  afterAll(async () => {
    await demoServer.close();
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("discovers, plans, records, mixes SFX, and renders 16:9 MP4, README GIF & zoomed PNG still", async () => {
    const workDir = path.join(tmpDir, "session");
    const mp4Path = path.join(tmpDir, "pulseboard-demo.mp4");

    // Use 20fps in E2E regression to keep CI fast while testing full 1920x1080 H.264 + AAC SFX
    const fullResult = await runFullPipeline({
      url: demoServer.url,
      workDir,
      outPath: mp4Path,
      config: {
        preset: "16:9",
        theme: "studio-dark",
        audio: "sfx",
        fps: 20,
        windowUrl: "pulseboard.local:3000",
      },
    });

    expect(fullResult.scenesCount).toBeGreaterThanOrEqual(2);
    expect(fullResult.eventsCount).toBeGreaterThanOrEqual(5);
    expect(fullResult.fileSizeBytes).toBeGreaterThan(40_000);

    const mp4Probe = await probeMedia(fullResult.outputPath);
    expect(mp4Probe.codec).toBe("h264");
    expect(mp4Probe.width).toBe(1920);
    expect(mp4Probe.height).toBe(1080);
    expect(mp4Probe.hasAudio).toBe(true);
    expect(mp4Probe.durationMs).toBeGreaterThan(1500);

    // Export 2-pass palette README GIF from the exact same recorded session
    const gifPath = path.join(tmpDir, "pulseboard-demo.gif");
    const gifRes = await runRenderCommand({
      sessionDir: fullResult.sessionDir,
      outPath: gifPath,
      config: { preset: "gif", theme: "aurora", audio: "off" },
    });
    expect(gifRes.render.preset).toBe("gif");
    const gifBytes = await readFile(gifPath);
    expect(gifBytes.subarray(0, 6).toString("ascii")).toBe("GIF89a");
    expect(gifBytes.length).toBeGreaterThan(20_000);

    // Verify visual studio still frame at first click shows active spring zoom + valid PNG
    const telemetry = parseTelemetry(
      JSON.parse(await readFile(fullResult.telemetryPath, "utf8")),
    );
    const firstClick = telemetry.events.find((e) => e.type === "click");
    const stillPath = path.join(tmpDir, "click-inspect.png");
    const still = await renderStudioStill({
      rawVideoPath: fullResult.rawVideoPath,
      telemetry,
      outputPath: stillPath,
      timestampMs: firstClick ? firstClick.tMs + 120 : 1200,
      config: { preset: "16:9", theme: "studio-dark" },
    });
    const pngBytes = await readFile(stillPath);
    expect(pngBytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))).toBe(true);
    expect(pngBytes.length).toBeGreaterThan(20_000);
    expect(still.cameraScale).toBeGreaterThan(1.1);
  }, 180_000);
});
