import { execFile } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { probeMedia } from "../src/record/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import {
  RENDER_PRESETS,
  STUDIO_THEMES,
  computeBackdropOrbPositions,
  computeWindowLayout,
  formatWindowUrlDisplay,
  renderStudioStill,
  renderStudioVideo,
} from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U06 Studio presets, themes & macOS window layout math", () => {
  it("defines all 4 presets, 8 curated themes, and deterministic living orb positions", () => {
    expect(RENDER_PRESETS["16:9"]).toMatchObject({ width: 1920, height: 1080, fps: 60, isGif: false });
    expect(RENDER_PRESETS["1:1"]).toMatchObject({ width: 1080, height: 1080, fps: 60, isGif: false });
    expect(RENDER_PRESETS["9:16"]).toMatchObject({ width: 1080, height: 1920, fps: 60, isGif: false });
    expect(RENDER_PRESETS.gif).toMatchObject({ width: 960, height: 540, isGif: true });

    expect(Object.keys(STUDIO_THEMES)).toEqual([
      "studio-dark",
      "aurora",
      "sunset",
      "slate",
      "minimal-light",
      "apple-clean",
      "pastel-aurora",
      "violet-glow",
    ]);

    expect(STUDIO_THEMES["apple-clean"].isLight).toBe(true);
    expect(STUDIO_THEMES["pastel-aurora"].lightCurtain).toBe(true);
    expect(STUDIO_THEMES["violet-glow"].accentColor).toBe("#7c3aed");

    const orbsA = computeBackdropOrbPositions(90, 60);
    const orbsB = computeBackdropOrbPositions(90, 60);
    const orbsLater = computeBackdropOrbPositions(240, 60);
    expect(orbsA).toEqual(orbsB);
    expect(orbsA[0].xPct).not.toBe(orbsLater[0].xPct);
    for (const orb of orbsA) {
      expect(orb.xPct).toBeGreaterThanOrEqual(0);
      expect(orb.xPct).toBeLessThanOrEqual(100);
      expect(orb.yPct).toBeGreaterThanOrEqual(0);
      expect(orb.yPct).toBeLessThanOrEqual(100);
    }
  });

  it("fits macOS window inside canvas bounds without overflow across all aspect presets", () => {
    for (const preset of ["16:9", "1:1", "9:16", "gif"] as const) {
      const layout = computeWindowLayout({
        preset,
        viewportWidth: 1440,
        viewportHeight: 900,
        paddingRatio: 0.065,
        windowFrame: "macos-dark",
        hasCaptions: true,
      });

      expect(layout.offsetX).toBeGreaterThan(0);
      expect(layout.offsetY).toBeGreaterThan(0);
      expect(layout.offsetX + layout.windowWidth).toBeLessThanOrEqual(layout.canvasWidth);
      expect(layout.offsetY + layout.windowHeight).toBeLessThanOrEqual(layout.canvasHeight);
      expect(layout.titlebarHeight).toBeGreaterThan(0);
      expect(layout.contentWidth / layout.contentHeight).toBeCloseTo(1440 / 900, 1);
    }
  });

  it("formats clean window URL bar strings", () => {
    expect(formatWindowUrlDisplay("http://localhost:3000/")).toBe("localhost:3000");
    expect(formatWindowUrlDisplay("http://localhost:3000/dashboard")).toBe("localhost:3000/dashboard");
    expect(formatWindowUrlDisplay("http://localhost:3000", "pulseboard.app")).toBe("pulseboard.app");
  });
});

describe("U06 Remotion studio compositor integration (still PNG, MP4 & 2-pass GIF)", () => {
  let tmpDir: string;
  let syntheticRawMp4: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u06-"));
    syntheticRawMp4 = path.join(tmpDir, "raw.mp4");
    // Generate a crisp 1-second 1280x720 60fps synthetic app video via FFmpeg
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=1280x720:rate=60:duration=1",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "15",
        syntheticRawMp4,
      ],
      { timeout: 30_000 },
    );
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("renders a PNG still, an MP4 clip, and a 2-pass palette GIF", async () => {
    const telemetry = parseTelemetry({
      version: SCHEMA_VERSION,
      capture: {
        url: "http://localhost:3000/board",
        viewportWidth: 1280,
        viewportHeight: 720,
        deviceScaleFactor: 2,
        fps: 60,
        durationMs: 800,
        rawVideoFile: "raw.mp4",
        recordingStartEpochMs: 1_798_325_100_000,
      },
      scenes: [
        {
          id: "scene-1",
          title: "Overview",
          caption: "Smooth spring-zoom & Bezier cursor.",
          startMs: 0,
          endMs: 800,
        },
      ],
      events: [
        { type: "scene", tMs: 0, sceneId: "scene-1" },
        {
          type: "click",
          tMs: 300,
          x: 640,
          y: 360,
          button: "left",
          selector: "#cta",
          zoomHint: 1.6,
        },
        { type: "key", tMs: 420, key: "k", display: "⌘ K", modifiers: ["Meta"], isTyping: false },
      ],
    });

    const stillPath = path.join(tmpDir, "frame.png");
    const still = await renderStudioStill({
      rawVideoPath: syntheticRawMp4,
      telemetry,
      outputPath: stillPath,
      timestampMs: 450,
      config: { preset: "16:9", theme: "aurora" },
    });
    expect(still.width).toBe(1920);
    expect(still.height).toBe(1080);
    expect(still.cameraScale).toBeGreaterThan(1.1);
    const stillStat = await stat(stillPath);
    expect(stillStat.size).toBeGreaterThan(10_000);

    const mp4Path = path.join(tmpDir, "demo.mp4");
    const mp4 = await renderStudioVideo({
      rawVideoPath: syntheticRawMp4,
      telemetry,
      outputPath: mp4Path,
      config: { preset: "1:1", theme: "studio-dark", fps: 20 },
    });
    const probe = await probeMedia(mp4.outputPath);
    expect(probe.codec).toBe("h264");
    expect(probe.width).toBe(1080);
    expect(probe.height).toBe(1080);
    expect(mp4.fileSizeBytes).toBeGreaterThan(10_000);

    const gifPath = path.join(tmpDir, "demo.gif");
    const gif = await renderStudioVideo({
      rawVideoPath: syntheticRawMp4,
      telemetry,
      outputPath: gifPath,
      config: { preset: "gif", theme: "sunset" },
    });
    expect(gif.preset).toBe("gif");
    expect(gif.fileSizeBytes).toBeGreaterThan(5_000);
  }, 120_000);
});
