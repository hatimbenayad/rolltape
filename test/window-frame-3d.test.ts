import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import {
  buildWindow3DTransform,
  computeSheenGradient,
  computeWindowLayout,
  getIphoneBezelMetrics,
  getTitlebarHeight,
  isIphoneFrameStyle,
  renderStudioStill,
} from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U24 3D Perspective WindowFrame & iPhone 16 Pro Chrome", () => {
  it("builds CSS 3D perspective transforms only when camera3d is enabled", () => {
    expect(buildWindow3DTransform(undefined)).toBeUndefined();
    expect(
      buildWindow3DTransform({
        enabled: false,
        perspectivePx: 1600,
        rotateXDeg: 0,
        rotateYDeg: 0,
        rotateZDeg: 0,
        sheenPos: 0.5,
      }),
    ).toBeUndefined();

    const tf = buildWindow3DTransform({
      enabled: true,
      perspectivePx: 1400,
      rotateXDeg: 7.5,
      rotateYDeg: -6.25,
      rotateZDeg: 1.2,
      sheenPos: 0.65,
    });
    expect(tf).toBe("perspective(1400px) rotateX(7.5deg) rotateY(-6.25deg) rotateZ(1.2deg)");
  });

  it("shifts diagonal specular sheen deterministically with sheenPos", () => {
    const left = computeSheenGradient(0.1, true);
    const right = computeSheenGradient(0.9, true);
    const dark = computeSheenGradient(0.5, false);

    expect(left).toContain("linear-gradient(122deg");
    expect(right).not.toBe(left);
    expect(dark).toContain("rgba(255,255,255,0.13)");
  });

  it("computes iPhone bezel metrics and zero titlebar height for iPhone frames", () => {
    expect(isIphoneFrameStyle("iphone-dark")).toBe(true);
    expect(isIphoneFrameStyle("iphone-light")).toBe(true);
    expect(isIphoneFrameStyle("macos-dark")).toBe(false);

    expect(getTitlebarHeight("iphone-dark", 1080)).toBe(0);
    expect(getTitlebarHeight("iphone-light", 1920)).toBe(0);
    expect(getTitlebarHeight("macos-dark", 1920)).toBe(36);

    const layout = computeWindowLayout({
      preset: "9:16",
      viewportWidth: 390,
      viewportHeight: 844,
      paddingRatio: 0.08,
      windowFrame: "iphone-dark",
      hasCaptions: false,
    });
    expect(layout.titlebarHeight).toBe(0);
    expect(layout.offsetX).toBeGreaterThan(0);
    expect(layout.offsetY).toBeGreaterThan(0);

    const metrics = getIphoneBezelMetrics(layout.windowWidth, layout.windowHeight);
    expect(metrics.outerRadiusPx).toBeGreaterThan(metrics.innerRadiusPx);
    expect(metrics.islandWidthPx).toBeGreaterThan(70);
    expect(metrics.islandHeightPx).toBeGreaterThanOrEqual(20);
  });

  describe("Remotion still render verification", () => {
    let tmpDir: string;
    let rawMp4: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u24-"));
      rawMp4 = path.join(tmpDir, "raw.mp4");
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "lavfi",
          "-i",
          "testsrc2=size=1280x720:rate=30:duration=0.6",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-pix_fmt",
          "yuv420p",
          rawMp4,
        ],
        { timeout: 30_000 },
      );
    });

    afterAll(async () => {
      await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    });

    it("renders both 3D tilted macOS light (16:9) and iPhone dark (9:16) stills", async () => {
      const telemetry = parseTelemetry({
        version: SCHEMA_VERSION,
        capture: {
          url: "http://localhost:3000",
          viewportWidth: 1280,
          viewportHeight: 720,
          deviceScaleFactor: 2,
          fps: 30,
          durationMs: 600,
          rawVideoFile: "raw.mp4",
          recordingStartEpochMs: 1_798_325_100_000,
        },
        scenes: [
          {
            id: "scene-1",
            title: "Hero",
            startMs: 0,
            endMs: 600,
          },
        ],
        events: [
          {
            type: "click",
            tMs: 250,
            x: 960,
            y: 260,
            button: "left",
            selector: "#btn",
            zoomHint: 1.5,
          },
        ],
      });

      const macos3dPath = path.join(tmpDir, "macos-3d.png");
      const macosRes = await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: macos3dPath,
        timestampMs: 260,
        config: {
          preset: "16:9",
          theme: "apple-clean",
          windowFrame: "macos-light",
          camera3d: {
            enabled: true,
            perspectivePx: 1400,
            entrancePitchDeg: 10,
            entranceYawDeg: -8,
            clickTiltDeg: 8,
            sheen: true,
          },
        },
      });
      expect(macosRes.width).toBe(1920);
      expect(macosRes.height).toBe(1080);
      expect((await stat(macos3dPath)).size).toBeGreaterThan(10_000);

      const iphonePath = path.join(tmpDir, "iphone-dark.png");
      const iphoneRes = await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry: {
          ...telemetry,
          capture: {
            ...telemetry.capture,
            viewportWidth: 390,
            viewportHeight: 844,
          },
        },
        outputPath: iphonePath,
        timestampMs: 260,
        config: {
          preset: "9:16",
          theme: "violet-glow",
          windowFrame: "iphone-dark",
          camera3d: {
            enabled: true,
            perspectivePx: 1600,
            entrancePitchDeg: 8,
            entranceYawDeg: 6,
            clickTiltDeg: 6,
            sheen: true,
          },
        },
      });
      expect(iphoneRes.width).toBe(1080);
      expect(iphoneRes.height).toBe(1920);
      expect((await stat(iphonePath)).size).toBeGreaterThan(10_000);

      const bufA = await readFile(macos3dPath);
      const bufB = await readFile(iphonePath);
      expect(bufA.equals(bufB)).toBe(false);
    }, 120_000);
  });
});
