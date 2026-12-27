import type { BoundingBox, RollTapeTelemetry, SpotlightConfig } from "../schema/index.js";
import { clamp } from "./bezier.js";
import type { SpotlightFrameState } from "./types.js";

interface SpotlightWindow {
  startMs: number;
  endMs: number;
  normBox: { x: number; y: number; width: number; height: number };
}

const FADE_IN_MS = 180;
const FADE_OUT_MS = 240;
const SPOTLIGHT_LEAD_MS = 120;
const SPOTLIGHT_HOLD_MS = 950;

export function createInactiveSpotlight(): SpotlightFrameState {
  return {
    active: false,
    opacity: 0,
    normBox: { x: 0, y: 0, width: 1, height: 1 },
    borderRadiusPx: 12,
  };
}

function normalizePaddedBox(
  box: BoundingBox,
  vw: number,
  vh: number,
  paddingPx: number,
): { x: number; y: number; width: number; height: number } {
  const x1 = clamp((box.x - paddingPx) / vw, 0, 1);
  const y1 = clamp((box.y - paddingPx) / vh, 0, 1);
  const x2 = clamp((box.x + box.width + paddingPx) / vw, 0, 1);
  const y2 = clamp((box.y + box.height + paddingPx) / vh, 0, 1);

  return {
    x: Math.round(x1 * 10_000) / 10_000,
    y: Math.round(y1 * 10_000) / 10_000,
    width: Math.round(Math.max(0.01, x2 - x1) * 10_000) / 10_000,
    height: Math.round(Math.max(0.01, y2 - y1) * 10_000) / 10_000,
  };
}

function buildSpotlightWindows(
  telemetry: RollTapeTelemetry,
  config: SpotlightConfig,
): SpotlightWindow[] {
  const vw = Math.max(1, telemetry.capture.viewportWidth);
  const vh = Math.max(1, telemetry.capture.viewportHeight);
  const windows: SpotlightWindow[] = [];

  for (const event of telemetry.events) {
    if (
      (event.type === "click" || event.type === "focus" || event.type === "hover") &&
      event.targetBox &&
      event.spotlight !== false
    ) {
      // Hover only spotlights when explicitly marked spotlight: true
      if (event.type === "hover" && event.spotlight !== true) continue;

      windows.push({
        startMs: Math.max(0, event.tMs - SPOTLIGHT_LEAD_MS),
        endMs: event.tMs + SPOTLIGHT_HOLD_MS,
        normBox: normalizePaddedBox(event.targetBox, vw, vh, config.radiusPaddingPx),
      });
    } else if (event.type === "key") {
      const last = windows[windows.length - 1];
      if (last && event.tMs <= last.endMs + 900) {
        last.endMs = Math.max(last.endMs, event.tMs + 650);
      }
    }
  }

  return windows;
}

export function solveSpotlightTimeline(
  telemetry: RollTapeTelemetry,
  config: SpotlightConfig,
  fps: number,
  totalFrames: number,
): SpotlightFrameState[] {
  const frames: SpotlightFrameState[] = [];

  if (!config.enabled) {
    for (let i = 0; i < totalFrames; i += 1) {
      frames.push(createInactiveSpotlight());
    }
    return frames;
  }

  const windows = buildSpotlightWindows(telemetry, config);
  const borderRadiusPx = Math.max(8, Math.round(config.radiusPaddingPx + 4));

  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = (frame / fps) * 1000;
    let matched: SpotlightWindow | undefined;

    for (let i = windows.length - 1; i >= 0; i -= 1) {
      const win = windows[i]!;
      if (tMs >= win.startMs && tMs <= win.endMs) {
        matched = win;
        break;
      }
    }

    if (!matched) {
      frames.push(createInactiveSpotlight());
      continue;
    }

    const inFactor = clamp((tMs - matched.startMs) / FADE_IN_MS, 0, 1);
    const outFactor = clamp((matched.endMs - tMs) / FADE_OUT_MS, 0, 1);
    const opacity = Math.round(Math.min(inFactor, outFactor) * config.dimOpacity * 1000) / 1000;

    frames.push({
      active: opacity > 0.005,
      opacity,
      normBox: matched.normBox,
      borderRadiusPx,
    });
  }

  return frames;
}
