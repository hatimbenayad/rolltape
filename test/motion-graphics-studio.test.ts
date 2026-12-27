import { execFile } from "node:child_process";
import { mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";
import {
  computeInteractiveCursorState,
  computeOverlayMotion,
  computeWindowLayout,
  formatAnimatedStatValue,
  renderStudioStill,
} from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U38 Remotion Motion Graphics Components (FloatingOverlays, Stat, Toggle/CTA, Macro-Card)", () => {
  it("computes spring-overshoot overlay motion, rolling stat count-up, and cursor toggle/click states", () => {
    const overlay = {
      type: "toggle" as const,
      label: "Row Level Security",
      xPct: 22,
      yPct: 76,
      rotateDeg: -4,
      delayMs: 200,
      accent: "success" as const,
    };

    const hidden = computeOverlayMotion(overlay, 100, 0.05, 6, 60, 0);
    expect(hidden.visible).toBe(false);

    const popping = computeOverlayMotion(overlay, 380, 0.25, 22, 60, 0);
    expect(popping.visible).toBe(true);
    expect(popping.scale).toBeGreaterThan(0.8);
    expect(popping.toggleOn).toBe(false);

    const toggled = computeOverlayMotion(overlay, 720, 0.5, 43, 60, 0);
    expect(toggled.toggleOn).toBe(true);

    expect(formatAnimatedStatValue(116300, 0.05, "", "+")).toBe("0+");
    expect(formatAnimatedStatValue(116300, 0.8, "", "+")).toBe("116,300+");

    const beforeClick = computeInteractiveCursorState(0.3);
    expect(beforeClick.activated).toBe(false);
    const afterClick = computeInteractiveCursorState(0.6);
    expect(afterClick.activated).toBe(true);
    expect(afterClick.sparkleProgress).toBeGreaterThan(0);

    const macro = computeWindowLayout({
      preset: "16:9",
      viewportWidth: 1440,
      viewportHeight: 900,
      paddingRatio: 0.06,
      windowFrame: "macos-light",
      hasCaptions: false,
      layout: "macro-card",
    });
    expect(macro.titlebarHeight).toBe(0);
    expect(macro.copyRect).toBeDefined();

    const bleed = computeWindowLayout({
      preset: "16:9",
      viewportWidth: 1440,
      viewportHeight: 900,
      paddingRatio: 0.06,
      windowFrame: "macos-light",
      hasCaptions: false,
      layout: "tilted-bleed",
    });
    expect(bleed.offsetX + bleed.windowWidth).toBeGreaterThan(bleed.canvasWidth * 0.9);
  });

  describe("Remotion still render verification for stat, toggle-hero & tilted-bleed", () => {
    let tmpDir: string;
    let rawMp4: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u38-"));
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

    it("renders stat counter, toggle-hero with cursor flip, and tilted-bleed with floating overlays", async () => {
      const telemetry = parseTelemetry({
        version: SCHEMA_VERSION,
        capture: {
          url: "https://supabase.com",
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
            id: "s-stat",
            kind: "stat",
            title: "116K Stars",
            durationMs: 800,
            stat: { value: 116300, suffix: "+", label: "GitHub Stars", badge: "Open Source" },
            overlays: [
              { type: "notification", label: "Deploy succeeded", sublabel: "#postgres", xPct: 78, yPct: 24, rotateDeg: 4, delayMs: 80, accent: "success" },
              { type: "sparkle", label: "s", xPct: 22, yPct: 28, rotateDeg: 0, delayMs: 50, accent: "primary" },
            ],
            startMs: 0,
            endMs: 0,
          },
          {
            id: "s-toggle",
            kind: "toggle-hero",
            title: "Enable RLS",
            headline: "Instant Row Level Security",
            accentWord: "Security",
            durationMs: 800,
            toggleHero: { label: "Row Level Security", sublabel: "Postgres Policies", initialOn: false },
            startMs: 0,
            endMs: 0,
          },
          {
            id: "s-bleed",
            kind: "recording",
            layout: "tilted-bleed",
            title: "Postgres Platform",
            headline: "Scale to millions",
            accentWord: "millions",
            overlays: [
              { type: "badge", label: "Edge Ready", xPct: 84, yPct: 18, rotateDeg: 7, delayMs: 60, accent: "danger" },
            ],
            startMs: 0,
            endMs: 600,
          },
        ],
        events: [],
      });

      const cfg = {
        preset: "16:9" as const,
        style: "launch" as const,
        theme: "apple-clean" as const,
        windowFrame: "macos-light" as const,
        fps: 30,
        camera3d: {
          enabled: true,
          perspectivePx: 1400,
          entrancePitchDeg: 10,
          entranceYawDeg: -10,
          clickTiltDeg: 6,
          sheen: true,
        },
      };

      const statPng = path.join(tmpDir, "stat.png");
      const r1 = await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: statPng,
        timestampMs: 500,
        config: cfg,
      });
      expect(r1.sceneKind).toBe("stat");
      expect((await stat(statPng)).size).toBeGreaterThan(10_000);

      const togglePng = path.join(tmpDir, "toggle.png");
      const r2 = await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: togglePng,
        timestampMs: 1320,
        config: cfg,
      });
      expect(r2.sceneKind).toBe("toggle-hero");
      expect((await stat(togglePng)).size).toBeGreaterThan(10_000);

      const bleedPng = path.join(tmpDir, "bleed.png");
      const r3 = await renderStudioStill({
        rawVideoPath: rawMp4,
        telemetry,
        outputPath: bleedPng,
        timestampMs: 1900,
        config: cfg,
      });
      expect(r3.sceneLayout).toBe("tilted-bleed");
      expect((await stat(bleedPng)).size).toBeGreaterThan(10_000);
    }, 120_000);
  });
});
