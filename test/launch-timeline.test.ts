import { describe, expect, it } from "vitest";
import { computeMotionTimeline } from "../src/motion/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

const multiKindTelemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 3000,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [
    {
      id: "hook",
      kind: "title",
      title: "Introducing PulseBoard",
      headline: "Introducing PulseBoard",
      accentWord: "PulseBoard",
      titleAnimation: "caret-type",
      durationMs: 1500,
      startMs: 0,
      endMs: 0,
    },
    {
      id: "rec-1",
      kind: "recording",
      layout: "headline-top",
      transition: "blur-zoom",
      title: "Create Task",
      headline: "Instant New Task",
      caption: "Click once to add tasks.",
      startMs: 0,
      endMs: 3000,
    },
    {
      id: "outro",
      kind: "outro",
      transition: "fade",
      title: "Try PulseBoard",
      headline: "Ship faster with PulseBoard",
      ctaLabel: "npx rolltape",
      titleAnimation: "blur-reveal",
      durationMs: 1500,
      startMs: 3000,
      endMs: 3000,
    },
  ],
  events: [
    {
      type: "click",
      tMs: 800,
      x: 720,
      y: 450,
      button: "left",
      targetBox: { x: 660, y: 425, width: 120, height: 50 },
      zoomHint: 2.4,
      spotlight: true,
    },
  ],
});

describe("U21 Unified Multi-Kind Launch Timeline Orchestrator", () => {
  it("stitches title + recording + outro with exact durationMs, videoTimeMs offsets, and impulses", () => {
    const timeline = computeMotionTimeline(multiKindTelemetry, {
      style: "launch",
      pacing: "launch",
      camera3d: {
        enabled: true,
        perspectivePx: 1600,
        entrancePitchDeg: 10,
        entranceYawDeg: -12,
        clickTiltDeg: 6,
        sheen: true,
      },
      spotlight: {
        enabled: true,
        dimOpacity: 0.35,
        radiusPaddingPx: 10,
      },
    });

    // 1500ms hook + 3000ms recording + 1500ms outro = 6000ms = 360 frames @ 60fps
    expect(timeline.durationMs).toBe(6000);
    expect(timeline.totalFrames).toBe(360);
    expect(timeline.segments).toHaveLength(3);
    expect(timeline.titleImpulses).toHaveLength(2);
    expect(timeline.transitionImpulses).toHaveLength(2);

    // Frame 30 (500ms): inside hook title -> videoTimeMs is null, cursor hidden
    const hookFrame = timeline.frames[30]!;
    expect(hookFrame.scene.kind).toBe("title");
    expect(hookFrame.videoTimeMs).toBeNull();
    expect(hookFrame.cursor.visible).toBe(false);

    // Frame 138 (2300ms): 800ms into recording (exact click time!) -> videoTimeMs == 800ms, spotlight active, zoomed!
    const clickFrame = timeline.frames[138]!;
    expect(clickFrame.scene.kind).toBe("recording");
    expect(clickFrame.scene.layout).toBe("headline-top");
    expect(clickFrame.videoTimeMs).toBeCloseTo(800, 0);
    expect(clickFrame.cursor.visible).toBe(true);
    expect(clickFrame.spotlight.active).toBe(true);
    expect(clickFrame.camera3d.enabled).toBe(true);

    // Frame 300 (5000ms): inside outro -> videoTimeMs is null
    const outroFrame = timeline.frames[300]!;
    expect(outroFrame.scene.kind).toBe("outro");
    expect(outroFrame.scene.ctaLabel).toBe("npx rolltape");
    expect(outroFrame.videoTimeMs).toBeNull();

    // Remapped zoom impulse falls inside the recording window (>= 1500ms)
    expect(timeline.zoomImpulses[0]!.tMs).toBeGreaterThanOrEqual(1500);
  });

  it("applies faster launch pacing spring convergence vs demo pacing", () => {
    const demoTl = computeMotionTimeline(multiKindTelemetry, { pacing: "demo" });
    const launchTl = computeMotionTimeline(multiKindTelemetry, { pacing: "launch" });

    // 250ms after click starts (tMs = 1500 + 800 = 2300ms -> frame 138), launch pacing zooms faster & higher
    expect(launchTl.frames[148]!.camera.scale).toBeGreaterThan(demoTl.frames[148]!.camera.scale);
  });
});
