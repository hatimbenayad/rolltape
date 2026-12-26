import { describe, expect, it } from "vitest";
import {
  buildNaturalArcControlPoints,
  clampFocusPoint,
  computeFittsDurationMs,
  computeMotionTimeline,
  cubicBezierPoint,
  humanCursorEase,
} from "../src/motion/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

const sampleTelemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 6000,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [
    {
      id: "scene-1",
      title: "Create Task",
      caption: "Click once and ship faster.",
      startMs: 0,
      endMs: 3200,
    },
    {
      id: "scene-2",
      title: "Corner Action",
      caption: "Edge-clamped zoom keeps framing tight.",
      startMs: 3200,
      endMs: 6000,
    },
  ],
  events: [
    { type: "scene", tMs: 0, sceneId: "scene-1" },
    { type: "pointer", tMs: 920, x: 1180, y: 160 },
    {
      type: "click",
      tMs: 1000,
      x: 1180,
      y: 160,
      button: "left",
      selector: '[data-testid="new-task"]',
      zoomHint: 1.7,
    },
    {
      type: "focus",
      tMs: 1450,
      selector: "input[name='title']",
      targetBox: { x: 400, y: 280, width: 420, height: 44 },
      zoomHint: 1.65,
    },
    { type: "key", tMs: 1550, key: "S", display: "S", modifiers: [], isTyping: true },
    { type: "key", tMs: 1620, key: "h", display: "H", modifiers: [], isTyping: true },
    { type: "key", tMs: 1690, key: "i", display: "I", modifiers: [], isTyping: true },
    { type: "key", tMs: 1760, key: "p", display: "P", modifiers: [], isTyping: true },
    { type: "key", tMs: 1920, key: "k", display: "⌘ K", modifiers: ["Meta"], isTyping: false },
    { type: "scene", tMs: 3200, sceneId: "scene-2" },
    // Extreme top-left corner click to stress-test edge clamping!
    {
      type: "click",
      tMs: 3800,
      x: 18,
      y: 16,
      button: "left",
      selector: '[data-testid="corner-logo"]',
      zoomHint: 2.0,
    },
  ],
});

describe("U05 Bezier cursor & Fitts math", () => {
  it("evaluates exact Bezier endpoints and non-collinear organic arc midpoint", () => {
    const p0 = { x: 100, y: 200 };
    const p3 = { x: 900, y: 500 };
    const { p1, p2 } = buildNaturalArcControlPoints(p0, p3, 0.16, 1);

    expect(cubicBezierPoint(p0, p1, p2, p3, 0)).toEqual(p0);
    expect(cubicBezierPoint(p0, p1, p2, p3, 1)).toEqual(p3);

    const mid = cubicBezierPoint(p0, p1, p2, p3, 0.5);
    const linearMidY = (p0.y + p3.y) / 2;
    // Arc deviates noticeably from straight line
    expect(Math.abs(mid.y - linearMidY)).toBeGreaterThan(15);
  });

  it("scales Fitts travel duration monotonically with distance within bounds", () => {
    const shortMs = computeFittsDurationMs(40, 240, 720);
    const medMs = computeFittsDurationMs(350, 240, 720);
    const farMs = computeFittsDurationMs(1400, 240, 720);
    expect(shortMs).toBeGreaterThanOrEqual(240);
    expect(farMs).toBeLessThanOrEqual(720);
    expect(farMs).toBeGreaterThan(medMs);
    expect(medMs).toBeGreaterThan(shortMs);

    expect(humanCursorEase(0)).toBe(0);
    expect(humanCursorEase(1)).toBe(1);
    expect(humanCursorEase(0.5)).toBeGreaterThan(0.4);
    expect(humanCursorEase(0.5)).toBeLessThan(0.75);
  });
});

describe("U05 Motion Timeline mathematical invariants", () => {
  it("is 100% bit-for-bit deterministic across repeated runs", () => {
    const a = computeMotionTimeline(sampleTelemetry);
    const b = computeMotionTimeline(sampleTelemetry);
    expect(a).toEqual(b);
    expect(a.totalFrames).toBe(360);
    expect(a.frames).toHaveLength(360);
  });

  it("guarantees zero NaNs, strict viewport edge clamping, and smooth continuity on every frame", () => {
    const timeline = computeMotionTimeline(sampleTelemetry);

    for (let i = 0; i < timeline.frames.length; i += 1) {
      const f = timeline.frames[i]!;
      expect(Number.isFinite(f.cursor.x)).toBe(true);
      expect(Number.isFinite(f.cursor.y)).toBe(true);
      expect(Number.isFinite(f.camera.scale)).toBe(true);
      expect(Number.isFinite(f.camera.focusX)).toBe(true);
      expect(Number.isFinite(f.camera.focusY)).toBe(true);

      // Camera scale stays in [1.0, maxZoom]
      expect(f.camera.scale).toBeGreaterThanOrEqual(1.0);
      expect(f.camera.scale).toBeLessThanOrEqual(2.0);

      // Strict viewport-edge clamping invariant: visible span never leaves [0, 1]
      const halfSpan = 0.5 / f.camera.scale;
      expect(f.camera.focusX - halfSpan).toBeGreaterThanOrEqual(-1e-3);
      expect(f.camera.focusX + halfSpan).toBeLessThanOrEqual(1 + 1e-3);
      expect(f.camera.focusY - halfSpan).toBeGreaterThanOrEqual(-1e-3);
      expect(f.camera.focusY + halfSpan).toBeLessThanOrEqual(1 + 1e-3);

      // Smooth frame-to-frame scale continuity (no jump cuts)
      if (i > 0) {
        const prev = timeline.frames[i - 1]!;
        expect(Math.abs(f.camera.scale - prev.camera.scale)).toBeLessThan(0.08);
      }
    }

    // Direct clampFocusPoint corner stress check
    const corner = clampFocusPoint(0.01, 0.01, 2.0);
    expect(corner).toEqual({ focusX: 0.25, focusY: 0.25 });
  });

  it("arrives accurately at click target, triggers click dip + ripple, and zooms smoothly", () => {
    const timeline = computeMotionTimeline(sampleTelemetry);
    // Frame 60 == 1000ms (first click at x=1180, y=160)
    const clickFrame = timeline.frames[60]!;
    expect(clickFrame.cursor.x).toBeCloseTo(1180, 0);
    expect(clickFrame.cursor.y).toBeCloseTo(160, 0);
    expect(clickFrame.cursor.clicking).toBe(true);

    // 90ms after click (frame 65), cursor should be visibly depressed and ripple expanding
    const postClick = timeline.frames[65]!;
    expect(postClick.cursor.scale).toBeLessThan(0.9);
    expect(postClick.cursor.ripples.length).toBeGreaterThanOrEqual(1);
    expect(postClick.cursor.ripples[0]!.radiusPx).toBeGreaterThan(4);

    // Around 1350ms (frame 81), spring camera should be strongly zoomed into the target
    const zoomedFrame = timeline.frames[81]!;
    expect(zoomedFrame.camera.scale).toBeGreaterThan(1.4);

    // Emits both zoom-in and zoom-out impulses for U07 audio engine
    expect(timeline.zoomImpulses.some((z) => z.direction === "in")).toBe(true);
    expect(timeline.zoomImpulses.some((z) => z.direction === "out")).toBe(true);
  });

  it("evaluates keystroke HUD (typing burst + shortcut pill) and scene captions", () => {
    const timeline = computeMotionTimeline(sampleTelemetry);

    // Frame 108 == 1800ms (just finished typing "Ship")
    const typingFrame = timeline.frames[108]!;
    expect(typingFrame.keystrokeHud.visible).toBe(true);
    expect(typingFrame.keystrokeHud.label).toBe("Ship");
    expect(typingFrame.keystrokeHud.isShortcut).toBe(false);

    // Frame 126 == 2100ms (shortly after ⌘ K at 1920ms)
    const shortcutFrame = timeline.frames[126]!;
    expect(shortcutFrame.keystrokeHud.visible).toBe(true);
    expect(shortcutFrame.keystrokeHud.label).toBe("⌘ K");
    expect(shortcutFrame.keystrokeHud.isShortcut).toBe(true);

    // Frame 40 == 667ms (scene-1 caption fully faded in)
    const captionFrame = timeline.frames[40]!;
    expect(captionFrame.caption.visible).toBe(true);
    expect(captionFrame.caption.text).toBe("Click once and ship faster.");
    expect(captionFrame.caption.opacity).toBe(1);
  });

  it("respects disabled cursor, zoom, captions, and keystrokes flags cleanly", () => {
    const timeline = computeMotionTimeline(sampleTelemetry, {
      captions: false,
      keystrokes: false,
      cursor: { enabled: false, sizePx: 26, clickRipple: true, arcCurvature: 0.16, minTravelMs: 240, maxTravelMs: 720 },
      zoom: {
        enabled: false,
        defaultFocusZoom: 1.55,
        maxZoom: 2.0,
        stiffness: 140,
        damping: 22,
        mass: 1,
        holdMs: 1100,
        mergeWindowMs: 1400,
      },
    });

    for (const f of timeline.frames) {
      expect(f.cursor.visible).toBe(false);
      expect(f.camera.scale).toBe(1);
      expect(f.camera.focusX).toBe(0.5);
      expect(f.camera.focusY).toBe(0.5);
      expect(f.caption.visible).toBe(false);
      expect(f.keystrokeHud.visible).toBe(false);
    }
  });
});
