import { describe, expect, it } from "vitest";
import { solveCameraTimeline, solveSpotlightTimeline } from "../src/motion/index.js";
import {
  DEFAULT_SPOTLIGHT_CONFIG,
  DEFAULT_ZOOM_PHYSICS,
  SCHEMA_VERSION,
  parseTelemetry,
} from "../src/schema/index.js";

const telemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 4000,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [{ id: "s1", title: "Macro Focus", startMs: 0, endMs: 4000 }],
  events: [
    {
      type: "click",
      tMs: 800,
      x: 42,
      y: 36,
      button: "left",
      targetBox: { x: 10, y: 12, width: 120, height: 42 },
      zoomHint: 3.1,
      spotlight: true,
    },
    { type: "key", tMs: 1450, key: "A", display: "A", modifiers: [], isTyping: true },
    { type: "key", tMs: 1650, key: "B", display: "B", modifiers: [], isTyping: true },
  ],
});

describe("U19 Focus Spotlight Vignette & Macro Zoom Engine", () => {
  it("stays completely inactive when spotlight is disabled", () => {
    const frames = solveSpotlightTimeline(telemetry, DEFAULT_SPOTLIGHT_CONFIG, 60, 120);
    expect(frames.every((f) => !f.active && f.opacity === 0)).toBe(true);
  });

  it("fades spotlight smoothly around normalized targetBox and extends hold during typing", () => {
    const cfg = { ...DEFAULT_SPOTLIGHT_CONFIG, enabled: true, dimOpacity: 0.4, radiusPaddingPx: 12 };
    const frames = solveSpotlightTimeline(telemetry, cfg, 60, 240);

    // Before lead-in (frame 10 == 167ms): inactive
    expect(frames[10]!.active).toBe(false);

    // At click peak (frame 60 == 1000ms): active at full dimOpacity
    const peak = frames[60]!;
    expect(peak.active).toBe(true);
    expect(peak.opacity).toBeCloseTo(0.4, 2);
    expect(peak.normBox.x).toBeGreaterThanOrEqual(0);
    expect(peak.normBox.y).toBeGreaterThanOrEqual(0);
    expect(peak.normBox.x + peak.normBox.width).toBeLessThanOrEqual(1);
    expect(peak.normBox.y + peak.normBox.height).toBeLessThanOrEqual(1);

    // Extended during typing burst (frame 114 == 1900ms): still active
    expect(frames[114]!.active).toBe(true);

    // After tail (frame 200 == 3333ms): faded back out
    expect(frames[200]!.active).toBe(false);
  });

  it("preserves strict corner viewport-edge clamping under 3.1x macro zoom", () => {
    const { cameraFrames } = solveCameraTimeline(
      telemetry,
      { ...DEFAULT_ZOOM_PHYSICS, defaultFocusZoom: 2.4, maxZoom: 3.2 },
      60,
      240,
    );

    const maxScale = Math.max(...cameraFrames.map((f) => f.scale));
    expect(maxScale).toBeGreaterThan(2.5);
    expect(maxScale).toBeLessThanOrEqual(3.2);

    for (const cam of cameraFrames) {
      const halfSpan = 0.5 / cam.scale;
      expect(cam.focusX - halfSpan).toBeGreaterThanOrEqual(-1e-3);
      expect(cam.focusX + halfSpan).toBeLessThanOrEqual(1 + 1e-3);
      expect(cam.focusY - halfSpan).toBeGreaterThanOrEqual(-1e-3);
      expect(cam.focusY + halfSpan).toBeLessThanOrEqual(1 + 1e-3);
    }
  });
});
