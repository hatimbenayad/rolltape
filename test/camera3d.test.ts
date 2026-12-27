import { describe, expect, it } from "vitest";
import { solveCamera3DTimeline } from "../src/motion/index.js";
import { DEFAULT_CAMERA_3D_CONFIG, SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

const telemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 5000,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [{ id: "s1", title: "Demo", startMs: 0, endMs: 5000 }],
  events: [
    // Left-side click at 1500ms
    { type: "click", tMs: 1500, x: 180, y: 200, button: "left" },
    // Right-side click at 3200ms
    { type: "click", tMs: 3200, x: 1260, y: 720, button: "left" },
  ],
});

describe("U18 Pure 3D Perspective Camera Rig", () => {
  it("returns neutral 0-degree frames when camera3d is disabled", () => {
    const frames = solveCamera3DTimeline(telemetry, DEFAULT_CAMERA_3D_CONFIG, 60, 120);
    expect(frames).toHaveLength(120);
    for (const f of frames) {
      expect(f.enabled).toBe(false);
      expect(f.rotateXDeg).toBe(0);
      expect(f.rotateYDeg).toBe(0);
      expect(f.rotateZDeg).toBe(0);
      expect(f.sheenPos).toBe(0.5);
    }
  });

  it("is 100% deterministic, sweeps in from entrance angles, and tilts toward clicked quadrants", () => {
    const cfg = {
      ...DEFAULT_CAMERA_3D_CONFIG,
      enabled: true,
      entrancePitchDeg: 12,
      entranceYawDeg: -14,
      clickTiltDeg: 8,
    };

    const a = solveCamera3DTimeline(telemetry, cfg, 60, 300);
    const b = solveCamera3DTimeline(telemetry, cfg, 60, 300);
    expect(a).toEqual(b);

    // Frame 0 starts at entrance sweep angles
    expect(a[0]!.rotateXDeg).toBeCloseTo(12, 0);
    expect(a[0]!.rotateYDeg).toBeCloseTo(-14, 0);

    // By ~1000ms (frame 60), entrance sweep settles near flat
    expect(Math.abs(a[60]!.rotateXDeg)).toBeLessThan(2.5);
    expect(Math.abs(a[60]!.rotateYDeg)).toBeLessThan(2.5);

    // Left click (~1800ms, frame 108) produces negative yaw; right click (~3500ms, frame 210) produces positive yaw
    expect(a[108]!.rotateYDeg).toBeLessThan(-3);
    expect(a[210]!.rotateYDeg).toBeGreaterThan(3);

    // Zero NaNs, bounded angles, and bounded per-frame angular velocity
    for (let i = 0; i < a.length; i += 1) {
      const f = a[i]!;
      expect(Number.isFinite(f.rotateXDeg)).toBe(true);
      expect(Number.isFinite(f.rotateYDeg)).toBe(true);
      expect(Number.isFinite(f.sheenPos)).toBe(true);
      expect(f.sheenPos).toBeGreaterThanOrEqual(0);
      expect(f.sheenPos).toBeLessThanOrEqual(1);
      if (i > 0) {
        expect(Math.abs(f.rotateYDeg - a[i - 1]!.rotateYDeg)).toBeLessThan(2.5);
      }
    }
  });
});
