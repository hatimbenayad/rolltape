import type { Camera3DConfig, RollTapeTelemetry } from "../schema/index.js";
import { clamp } from "./bezier.js";
import { stepSpring1D } from "./spring.js";
import type { Spring1DState } from "./spring.js";
import type { Camera3DFrameState } from "./types.js";

interface TiltWindow {
  startMs: number;
  endMs: number;
  pitchDeg: number;
  yawDeg: number;
  rollDeg: number;
}

const ENTRANCE_HOLD_MS = 160;
const CLICK_LEAD_MS = 140;
const CLICK_TILT_HOLD_MS = 950;
const SCROLL_PITCH_DEG = 7.5;
const SCROLL_HOLD_MS = 420;
const MAX_ABS_ANGLE_DEG = 24;

function buildTiltWindows(
  telemetry: RollTapeTelemetry,
  config: Camera3DConfig,
): TiltWindow[] {
  const vw = Math.max(1, telemetry.capture.viewportWidth);
  const vh = Math.max(1, telemetry.capture.viewportHeight);
  const windows: TiltWindow[] = [];

  for (const event of telemetry.events) {
    if (event.type === "click") {
      const normX = clamp(event.x / vw, 0, 1);
      const normY = clamp(event.y / vh, 0, 1);
      windows.push({
        startMs: Math.max(0, event.tMs - CLICK_LEAD_MS),
        endMs: event.tMs + CLICK_TILT_HOLD_MS,
        yawDeg: clamp((normX - 0.5) * 2 * config.clickTiltDeg, -18, 18),
        pitchDeg: clamp((0.5 - normY) * 2 * (config.clickTiltDeg * 0.7), -16, 16),
        rollDeg: clamp((normX - 0.5) * -2.2, -3, 3),
      });
    } else if (event.type === "focus") {
      const cx = event.targetBox.x + event.targetBox.width / 2;
      const cy = event.targetBox.y + event.targetBox.height / 2;
      const normX = clamp(cx / vw, 0, 1);
      const normY = clamp(cy / vh, 0, 1);
      windows.push({
        startMs: Math.max(0, event.tMs - CLICK_LEAD_MS),
        endMs: event.tMs + CLICK_TILT_HOLD_MS,
        yawDeg: clamp((normX - 0.5) * 2 * (config.clickTiltDeg * 0.85), -16, 16),
        pitchDeg: clamp((0.5 - normY) * 2 * (config.clickTiltDeg * 0.6), -14, 14),
        rollDeg: clamp((normX - 0.5) * -1.8, -3, 3),
      });
    } else if (event.type === "scroll" && Math.abs(event.deltaY) >= 8) {
      windows.push({
        startMs: event.tMs,
        endMs: event.tMs + SCROLL_HOLD_MS,
        yawDeg: 0,
        pitchDeg: SCROLL_PITCH_DEG,
        rollDeg: 0,
      });
    }
  }

  return windows;
}

function sampleTiltTarget(
  windows: readonly TiltWindow[],
  tMs: number,
  config: Camera3DConfig,
): { pitchDeg: number; yawDeg: number; rollDeg: number } {
  if (tMs <= ENTRANCE_HOLD_MS) {
    return {
      pitchDeg: config.entrancePitchDeg,
      yawDeg: config.entranceYawDeg,
      rollDeg: clamp(config.entranceYawDeg * 0.14, -4, 4),
    };
  }

  for (let i = windows.length - 1; i >= 0; i -= 1) {
    const w = windows[i]!;
    if (tMs >= w.startMs && tMs <= w.endMs) {
      return { pitchDeg: w.pitchDeg, yawDeg: w.yawDeg, rollDeg: w.rollDeg };
    }
  }

  return { pitchDeg: 0, yawDeg: 0, rollDeg: 0 };
}

export function createNeutralCamera3D(perspectivePx = 1600): Camera3DFrameState {
  return {
    enabled: false,
    perspectivePx,
    rotateXDeg: 0,
    rotateYDeg: 0,
    rotateZDeg: 0,
    sheenPos: 0.5,
  };
}

export function solveCamera3DTimeline(
  telemetry: RollTapeTelemetry,
  config: Camera3DConfig,
  fps: number,
  totalFrames: number,
): Camera3DFrameState[] {
  const frames: Camera3DFrameState[] = [];

  if (!config.enabled) {
    const neutral = createNeutralCamera3D(config.perspectivePx);
    for (let i = 0; i < totalFrames; i += 1) {
      frames.push({ ...neutral });
    }
    return frames;
  }

  const dtSec = 1 / fps;
  const windows = buildTiltWindows(telemetry, config);
  const springParams = { stiffness: 90, damping: 19, mass: 1 };

  let pitchSpring: Spring1DState = { value: config.entrancePitchDeg, velocity: 0 };
  let yawSpring: Spring1DState = { value: config.entranceYawDeg, velocity: 0 };
  let rollSpring: Spring1DState = {
    value: clamp(config.entranceYawDeg * 0.14, -4, 4),
    velocity: 0,
  };

  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = (frame / fps) * 1000;
    const target = sampleTiltTarget(windows, tMs, config);

    pitchSpring = stepSpring1D(pitchSpring, target.pitchDeg, springParams, dtSec);
    yawSpring = stepSpring1D(yawSpring, target.yawDeg, springParams, dtSec);
    rollSpring = stepSpring1D(rollSpring, target.rollDeg, springParams, dtSec);

    const rotateXDeg = Math.round(clamp(pitchSpring.value, -MAX_ABS_ANGLE_DEG, MAX_ABS_ANGLE_DEG) * 100) / 100;
    const rotateYDeg = Math.round(clamp(yawSpring.value, -MAX_ABS_ANGLE_DEG, MAX_ABS_ANGLE_DEG) * 100) / 100;
    const rotateZDeg = Math.round(clamp(rollSpring.value, -8, 8) * 100) / 100;

    const sheenPos = config.sheen
      ? Math.round(clamp(0.5 + (rotateYDeg / 24) * 0.45 - (rotateXDeg / 24) * 0.2, 0, 1) * 1000) /
        1000
      : 0.5;

    frames.push({
      enabled: true,
      perspectivePx: config.perspectivePx,
      rotateXDeg,
      rotateYDeg,
      rotateZDeg,
      sheenPos,
    });
  }

  return frames;
}
