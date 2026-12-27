import { execFile } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { probeMedia } from "../src/record/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import {
  buildTransitionStageStyle,
  computeWindowLayout,
  renderStudioVideo,
} from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U26 Launch Layouts (split-left/split-right/headline-top) & Whip-Blur Composition", () => {
  it("computes non-overlapping copy & window rects for split-left, split-right, and headline-top", () => {
    const left = computeWindowLayout({
      preset: "16:9",
      viewportWidth: 1440,
      viewportHeight: 900,
      paddingRatio: 0.06,
      windowFrame: "macos-light",
      hasCaptions: false,
      layout: "split-left",
    });
    expect(left.layoutMode).toBe("split-left");
    expect(left.copyRect).toBeDefined();
    expect(left.copyRect!.x + left.copyRect!.width).toBeLessThan(left.offsetX);
    expect(left.offsetX + left.windowWidth).toBeLessThanOrEqual(left.canvasWidth);

    const right = computeWindowLayout({
      preset: "16:9",
      viewportWidth: 1440,
      viewportHeight: 900,
      paddingRatio: 0.06,
      windowFrame: "macos-light",
      hasCaptions: false,
      layout: "split-right",
    });
    expect(right.layoutMode).toBe("split-right");
    expect(right.copyRect).toBeDefined();
    expect(right.offsetX + right.windowWidth).toBeLessThan(right.copyRect!.x);
    expect(right.copyRect!.x + right.copyRect!.width).toBeLessThanOrEqual(right.canvasWidth);

    const top = computeWindowLayout({
      preset: "16:9",
      viewportWidth: 1440,
      viewportHeight: 900,
      paddingRatio: 0.06,
      windowFrame: "macos-light",
      hasCaptions: false,
      layout: "headline-top",
    });
    expect(top.layoutMode).toBe("headline-top");
    expect(top.copyRect).toBeDefined();
    expect(top.copyRect!.align).toBe("center");
    expect(top.copyRect!.y + top.copyRect!.height).toBeLessThanOrEqual(top.offsetY);
    expect(top.offsetY + top.windowHeight).toBeLessThanOrEqual(top.canvasHeight);

    // Portrait 9:16 degrades split-left to stacked headline-top so app window never squashes
    const portraitSplit = computeWindowLayout({
      preset: "9:16",
      viewportWidth: 390,
      viewportHeight: 844,
      paddingRatio: 0.06,
      windowFrame: "iphone-dark",
      hasCaptions: false,
      layout: "split-left",
    });
    expect(portraitSplit.layoutMode).toBe("headline-top");
    expect(portraitSplit.copyRect).toBeDefined();
  });

  it("maps TransitionFrameState to CSS transform/filter/opacity only when active", () => {
    expect(
      buildTransitionStageStyle({
        active: false,
        kind: "none",
        offsetXRatio: 0,
        offsetYRatio: 0,
        blurPx: 0,
        scale: 1,
        opacity: 1,
      }),
    ).toEqual({});

    const whip = buildTransitionStageStyle({
      active: true,
      kind: "whip-left",
      offsetXRatio: -0.22,
      offsetYRatio: 0,
      blurPx: 10.5,
      scale: 1.03,
      opacity: 0.88,
    });
    expect(whip.transform).toContain("translate3d(-22%, 0%, 0)");
    expect(whip.transform).toContain("scale(1.03)");
    expect(whip.filter).toBe("blur(10.5px)");
    expect(whip.opacity).toBe(0.88);
  });

  describe("Multi-scene launch MP4 integration render", () => {
    let tmpDir: string;
    let rawMp4: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u26-"));
      rawMp4 = path.join(tmpDir, "raw.mp4");
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "lavfi",
          "-i",
          "testsrc2=size=1280x720:rate=30:duration=0.8",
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

    it("renders a multi-scene launch MP4 (title + 3D split-left recording + outro) verified by ffprobe", async () => {
      const telemetry = parseTelemetry({
        version: SCHEMA_VERSION,
        capture: {
          url: "http://localhost:3000",
          viewportWidth: 1280,
          viewportHeight: 720,
          deviceScaleFactor: 2,
          fps: 30,
          durationMs: 700,
          rawVideoFile: "raw.mp4",
          recordingStartEpochMs: 1_798_325_100_000,
        },
        scenes: [
          {
            id: "scene-0-hook",
            kind: "title",
            title: "Meet PulseBoard",
            headline: "Meet PulseBoard.",
            accentWord: "PulseBoard.",
            subtitle: "Ship product demos in one command.",
            titleAnimation: "caret-type",
            durationMs: 500,
            startMs: 0,
            endMs: 0,
          },
          {
            id: "scene-1-split",
            kind: "recording",
            layout: "split-left",
            transition: "whip-left",
            title: "Instant Focus",
            headline: "Zero-config 3D focus",
            accentWord: "3D",
            subtitle: "Spring zoom, spotlight cutout, and specular sheen.",
            startMs: 0,
            endMs: 700,
          },
          {
            id: "scene-outro",
            kind: "outro",
            transition: "blur-zoom",
            title: "Try RollTape",
            headline: "Start rolling today.",
            accentWord: "rolling",
            ctaLabel: "npx rolltape",
            titleAnimation: "blur-reveal",
            durationMs: 500,
            startMs: 700,
            endMs: 700,
          },
        ],
        events: [
          {
            type: "click",
            tMs: 280,
            x: 640,
            y: 360,
            button: "left",
            selector: "#launch-cta",
            targetBox: { x: 520, y: 315, width: 240, height: 90 },
            spotlight: true,
            zoomHint: 1.9,
          },
        ],
      });

      const outMp4 = path.join(tmpDir, "launch.mp4");
      const res = await renderStudioVideo({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: outMp4,
        config: {
          preset: "16:9",
          style: "launch",
          pacing: "launch",
          theme: "apple-clean",
          windowFrame: "macos-light",
          fps: 20,
          camera3d: {
            enabled: true,
            perspectivePx: 1400,
            entrancePitchDeg: 9,
            entranceYawDeg: -10,
            clickTiltDeg: 7,
            sheen: true,
          },
          spotlight: { enabled: true, dimOpacity: 0.36, radiusPaddingPx: 12 },
          brand: { name: "PulseBoard", badge: "LAUNCH", position: "top-left" },
        },
      });

      const probe = await probeMedia(res.outputPath);
      expect(probe.codec).toBe("h264");
      expect(probe.width).toBe(1920);
      expect(probe.height).toBe(1080);
      // 500ms title + 700ms recording + 500ms outro = 1700ms total
      expect(probe.durationMs).toBeGreaterThanOrEqual(1500);
      expect(probe.durationMs).toBeLessThanOrEqual(2100);
      expect((await stat(outMp4)).size).toBeGreaterThan(20_000);
    }, 120_000);
  });
});
