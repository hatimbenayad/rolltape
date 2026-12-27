import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDemoAppServer } from "../fixtures/demo-app/server.js";
import type { DemoAppServer } from "../fixtures/demo-app/server.js";
import { buildRenderConfigFromFlags } from "../src/cli/index.js";
import { runFullPipeline } from "../src/cli/orchestrator.js";
import { probeMedia } from "../src/record/index.js";
import { parseTelemetry } from "../src/schema/index.js";
import { renderStudioStill } from "../src/studio/index.js";

describe("U32 Launch Mode E2E pipeline regression on bundled PulseBoard fixture", () => {
  let demoServer: DemoAppServer;
  let tmpDir: string;

  beforeAll(async () => {
    demoServer = await startDemoAppServer();
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u32-launch-"));
  });

  afterAll(async () => {
    await demoServer.close();
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("plans, records, mixes SFX + auto BGM, and renders a 16:9 Launch MP4 + hook, spotlight & 9:16 iPhone stills", async () => {
    const workDir = path.join(tmpDir, "session");
    const mp4Path = path.join(tmpDir, "pulseboard-launch.mp4");

    const launchConfig = buildRenderConfigFromFlags({
      style: "launch",
      pacing: "launch",
      preset: "16:9",
      bgm: "auto",
      brand: "PulseBoard",
      brandBadge: "v0.2",
      windowUrl: "pulseboard.local:3000",
    });

    const result = await runFullPipeline({
      url: demoServer.url,
      workDir,
      outPath: mp4Path,
      config: {
        ...launchConfig,
        fps: 20, // fast deterministic CI render while exercising full 1920x1080 launch pipeline
      },
    });

    expect(result.style).toBe("launch");
    expect(result.pacing).toBe("launch");
    expect(result.theme).toBe("apple-clean");
    expect(result.bgmMode).toBe("auto");
    expect(result.scenesCount).toBeGreaterThanOrEqual(3); // hook title + recording(s) + outro CTA

    const probe = await probeMedia(result.outputPath);
    expect(probe.codec).toBe("h264");
    expect(probe.width).toBe(1920);
    expect(probe.height).toBe(1080);
    expect(probe.hasAudio).toBe(true);
    expect(probe.durationMs).toBeGreaterThan(3000);

    const telemetry = parseTelemetry(JSON.parse(await readFile(result.telemetryPath, "utf8")));
    expect(telemetry.scenes[0]?.kind).toBe("title");
    expect(telemetry.scenes[telemetry.scenes.length - 1]?.kind).toBe("outro");

    // 1. Inspect hook title frame
    const hookStillPath = path.join(tmpDir, "hook.png");
    const hookStill = await renderStudioStill({
      rawVideoPath: result.rawVideoPath,
      telemetry,
      outputPath: hookStillPath,
      timestampMs: 700,
      config: { ...launchConfig, fps: 20 },
    });
    expect(hookStill.sceneKind).toBe("title");
    expect((await stat(hookStillPath)).size).toBeGreaterThan(10_000);

    // 2. Inspect active 3D + spotlight click frame inside recording
    const hookDurMs = telemetry.scenes[0]?.durationMs ?? 1800;
    const firstClick = telemetry.events.find((e) => e.type === "click");
    expect(firstClick).toBeDefined();

    const spotStillPath = path.join(tmpDir, "spotlight-3d.png");
    const spotStill = await renderStudioStill({
      rawVideoPath: result.rawVideoPath,
      telemetry,
      outputPath: spotStillPath,
      timestampMs: hookDurMs + (firstClick ? firstClick.tMs + 120 : 500),
      config: { ...launchConfig, fps: 20 },
    });
    expect(spotStill.sceneKind).toBe("recording");
    expect(spotStill.camera3d.enabled).toBe(true);
    expect(spotStill.cameraScale).toBeGreaterThan(1.1);
    expect((await stat(spotStillPath)).size).toBeGreaterThan(10_000);

    // 3. Render 9:16 iPhone dark vertical launch frame
    const iphoneStillPath = path.join(tmpDir, "iphone-9x16.png");
    const iphoneConfig = buildRenderConfigFromFlags({
      style: "launch",
      preset: "9:16",
      theme: "violet-glow",
      brand: "PulseBoard",
    });
    const iphoneStill = await renderStudioStill({
      rawVideoPath: result.rawVideoPath,
      telemetry,
      outputPath: iphoneStillPath,
      timestampMs: hookDurMs + (firstClick ? firstClick.tMs + 120 : 500),
      config: { ...iphoneConfig, fps: 20 },
    });
    expect(iphoneStill.width).toBe(1080);
    expect(iphoneStill.height).toBe(1920);
    expect((await stat(iphoneStillPath)).size).toBeGreaterThan(10_000);
  }, 180_000);
});
