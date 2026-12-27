import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import {
  buildSpotlightCutoutPath,
  getBrandPositionStyle,
  renderStudioStill,
} from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U25 Focus Spotlight Vignette & Corner Brand Watermark", () => {
  it("builds valid SVG evenodd cutout paths and clamps radius to small boxes", () => {
    const geom = buildSpotlightCutoutPath(
      { x: 0.25, y: 0.3, width: 0.2, height: 0.1 },
      1000,
      500,
      14,
    );

    expect(geom.x).toBe(250);
    expect(geom.y).toBe(150);
    expect(geom.width).toBe(200);
    expect(geom.height).toBe(50);
    expect(geom.radius).toBe(14);
    expect(geom.d).toContain("M 0 0 H 1000 V 500 H 0 Z");
    expect(geom.d).toContain("A 14 14 0 0 1");

    const tiny = buildSpotlightCutoutPath(
      { x: 0.5, y: 0.5, width: 0.01, height: 0.01 },
      1000,
      500,
      30,
    );
    expect(tiny.radius).toBeLessThanOrEqual(tiny.height / 2);
  });

  it("computes corner positioning for all 4 brand watermark anchors", () => {
    expect(getBrandPositionStyle("top-left", 32)).toEqual({ top: 32, left: 32 });
    expect(getBrandPositionStyle("top-right", 32)).toEqual({ top: 32, right: 32 });
    expect(getBrandPositionStyle("bottom-left", 24)).toEqual({ bottom: 24, left: 24 });
    expect(getBrandPositionStyle("bottom-right", 24)).toEqual({ bottom: 24, right: 24 });
  });

  describe("Remotion still render verification", () => {
    let tmpDir: string;
    let rawMp4: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u25-"));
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

    it("renders active focus spotlight + corner brand watermark visibly distinct from plain still", async () => {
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
            title: "Focus",
            startMs: 0,
            endMs: 600,
          },
        ],
        events: [
          {
            type: "click",
            tMs: 220,
            x: 640,
            y: 360,
            button: "left",
            selector: "#primary-cta",
            targetBox: { x: 520, y: 320, width: 240, height: 80 },
            spotlight: true,
            zoomHint: 1.5,
          },
        ],
      });

      const plainPath = path.join(tmpDir, "plain.png");
      const spotlightPath = path.join(tmpDir, "spotlight-brand.png");

      await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: plainPath,
        timestampMs: 320,
        config: {
          preset: "16:9",
          theme: "apple-clean",
          windowFrame: "macos-light",
        },
      });

      await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: spotlightPath,
        timestampMs: 320,
        config: {
          preset: "16:9",
          theme: "apple-clean",
          windowFrame: "macos-light",
          spotlight: { enabled: true, dimOpacity: 0.42, radiusPaddingPx: 12 },
          brand: { name: "RollTape", badge: "v0.2", position: "top-left" },
        },
      });

      expect((await stat(plainPath)).size).toBeGreaterThan(10_000);
      expect((await stat(spotlightPath)).size).toBeGreaterThan(10_000);

      const plainBuf = await readFile(plainPath);
      const spotBuf = await readFile(spotlightPath);
      expect(plainBuf.equals(spotBuf)).toBe(false);
    }, 120_000);
  });
});
