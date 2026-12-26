import type { RollTapeTelemetry, ZoomPhysicsConfig } from "../schema/index.js";
import { clamp } from "./bezier.js";
import { clampFocusPoint, stepSpring1D } from "./spring.js";
import type { Spring1DState } from "./spring.js";
import type { CameraFrameState, ZoomImpulse } from "./types.js";

interface FocusWindow {
  startMs: number;
  endMs: number;
  focusX: number;
  focusY: number;
  scale: number;
}

const LEAD_IN_MS = 180;

export function buildFocusWindows(
  telemetry: RollTapeTelemetry,
  config: ZoomPhysicsConfig,
): FocusWindow[] {
  if (!config.enabled) {
    return [];
  }

  const vw = telemetry.capture.viewportWidth;
  const vh = telemetry.capture.viewportHeight;
  const windows: FocusWindow[] = [];

  for (const event of telemetry.events) {
    if (event.type === "click") {
      const targetScale = clamp(event.zoomHint ?? config.defaultFocusZoom, 1, config.maxZoom);
      if (targetScale <= 1.02) continue;
      windows.push({
        startMs: Math.max(0, event.tMs - LEAD_IN_MS),
        endMs: event.tMs + config.holdMs,
        focusX: clamp(event.x / vw, 0, 1),
        focusY: clamp(event.y / vh, 0, 1),
        scale: targetScale,
      });
    } else if (event.type === "focus") {
      const targetScale = clamp(event.zoomHint ?? config.defaultFocusZoom, 1, config.maxZoom);
      if (targetScale <= 1.02) continue;
      const cx = event.targetBox.x + event.targetBox.width / 2;
      const cy = event.targetBox.y + event.targetBox.height / 2;
      windows.push({
        startMs: Math.max(0, event.tMs - LEAD_IN_MS),
        endMs: event.tMs + config.holdMs,
        focusX: clamp(cx / vw, 0, 1),
        focusY: clamp(cy / vh, 0, 1),
        scale: targetScale,
      });
    } else if (event.type === "hover" && event.zoomHint && event.zoomHint > 1.05) {
      const targetScale = clamp(event.zoomHint, 1, config.maxZoom);
      windows.push({
        startMs: Math.max(0, event.tMs - LEAD_IN_MS),
        endMs: event.tMs + Math.round(config.holdMs * 0.7),
        focusX: clamp(event.x / vw, 0, 1),
        focusY: clamp(event.y / vh, 0, 1),
        scale: targetScale,
      });
    } else if (event.type === "key") {
      // Extend active focus hold during typing bursts so camera stays steady on input
      const active = windows[windows.length - 1];
      if (active && event.tMs <= active.endMs + config.mergeWindowMs) {
        active.endMs = Math.max(active.endMs, event.tMs + Math.round(config.holdMs * 0.75));
      }
    }
  }

  // Merge adjacent windows within mergeWindowMs by extending previous endMs to next startMs
  // so the camera glides smoothly between nearby targets without zooming all the way out
  for (let i = 0; i < windows.length - 1; i += 1) {
    const curr = windows[i]!;
    const next = windows[i + 1]!;
    if (next.startMs - curr.endMs <= config.mergeWindowMs) {
      curr.endMs = Math.max(curr.endMs, next.startMs);
    }
  }

  return windows;
}

function sampleCameraTarget(
  windows: readonly FocusWindow[],
  tMs: number,
): { scale: number; focusX: number; focusY: number } {
  // Latest active window wins when overlapping
  for (let i = windows.length - 1; i >= 0; i -= 1) {
    const win = windows[i]!;
    if (tMs >= win.startMs && tMs <= win.endMs) {
      return { scale: win.scale, focusX: win.focusX, focusY: win.focusY };
    }
  }
  return { scale: 1, focusX: 0.5, focusY: 0.5 };
}

export function solveCameraTimeline(
  telemetry: RollTapeTelemetry,
  config: ZoomPhysicsConfig,
  fps: number,
  totalFrames: number,
): { cameraFrames: CameraFrameState[]; zoomImpulses: ZoomImpulse[] } {
  const dtSec = 1 / fps;
  const windows = buildFocusWindows(telemetry, config);
  const springParams = {
    stiffness: config.stiffness,
    damping: config.damping,
    mass: config.mass,
  };

  let scaleSpring: Spring1DState = { value: 1, velocity: 0 };
  let xSpring: Spring1DState = { value: 0.5, velocity: 0 };
  let ySpring: Spring1DState = { value: 0.5, velocity: 0 };

  const cameraFrames: CameraFrameState[] = [];
  const zoomImpulses: ZoomImpulse[] = [];
  let prevTargetZoomed = false;
  let lastImpulseMs = -1000;

  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = (frame / fps) * 1000;

    if (!config.enabled) {
      cameraFrames.push({
        scale: 1,
        focusX: 0.5,
        focusY: 0.5,
        translateXRatio: 0,
        translateYRatio: 0,
        zoomVelocity: 0,
      });
      continue;
    }

    const rawTarget = sampleCameraTarget(windows, tMs);
    const isTargetZoomed = rawTarget.scale > 1.05;
    if (isTargetZoomed !== prevTargetZoomed && tMs - lastImpulseMs >= 400) {
      zoomImpulses.push({
        tMs: Math.round(tMs),
        frame,
        direction: isTargetZoomed ? "in" : "out",
        magnitude: Math.round(Math.abs(rawTarget.scale - scaleSpring.value) * 100) / 100,
      });
      lastImpulseMs = tMs;
    }
    prevTargetZoomed = isTargetZoomed;

    const clampedTarget = clampFocusPoint(rawTarget.focusX, rawTarget.focusY, rawTarget.scale);

    scaleSpring = stepSpring1D(scaleSpring, rawTarget.scale, springParams, dtSec);
    xSpring = stepSpring1D(xSpring, clampedTarget.focusX, springParams, dtSec);
    ySpring = stepSpring1D(ySpring, clampedTarget.focusY, springParams, dtSec);

    const safeScale = clamp(scaleSpring.value, 1, config.maxZoom);
    if (safeScale !== scaleSpring.value) {
      scaleSpring = { value: safeScale, velocity: 0 };
    }

    const clamped = clampFocusPoint(xSpring.value, ySpring.value, safeScale);

    // Transform offset to center (focusX, focusY) when scaling around (50%, 50%)
    const translateXRatio = (0.5 - clamped.focusX) * safeScale;
    const translateYRatio = (0.5 - clamped.focusY) * safeScale;

    cameraFrames.push({
      scale: Math.round(safeScale * 10_000) / 10_000,
      focusX: Math.round(clamped.focusX * 10_000) / 10_000,
      focusY: Math.round(clamped.focusY * 10_000) / 10_000,
      translateXRatio: Math.round(translateXRatio * 10_000) / 10_000,
      translateYRatio: Math.round(translateYRatio * 10_000) / 10_000,
      zoomVelocity: Math.round(scaleSpring.velocity * 1000) / 1000,
    });
  }

  return { cameraFrames, zoomImpulses };
}
