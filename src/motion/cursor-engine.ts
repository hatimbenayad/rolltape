import type { CursorPhysicsConfig, RollTapeTelemetry } from "../schema/index.js";
import {
  buildNaturalArcControlPoints,
  clamp,
  computeFittsDurationMs,
  cubicBezierPoint,
  distance2D,
  humanCursorEase,
} from "./bezier.js";
import type { CursorFrameState, CursorRippleState, Point2D } from "./types.js";

interface CursorWaypoint {
  tMs: number;
  x: number;
  y: number;
  kind: "rest" | "pointer" | "hover" | "click" | "focus";
}

interface ClickPulse {
  tMs: number;
  x: number;
  y: number;
}

interface CursorSegment {
  startMs: number;
  endMs: number;
  p0: Point2D;
  p1: Point2D;
  p2: Point2D;
  p3: Point2D;
}

const CLICK_SCALE_DURATION_MS = 180;
const CLICK_RIPPLE_DURATION_MS = 420;
const MAX_RIPPLE_RADIUS_PX = 30;

export function extractCursorWaypoints(telemetry: RollTapeTelemetry): {
  waypoints: CursorWaypoint[];
  clicks: ClickPulse[];
} {
  const rawWaypoints: CursorWaypoint[] = [];
  const clicks: ClickPulse[] = [];

  for (const event of telemetry.events) {
    switch (event.type) {
      case "click":
        rawWaypoints.push({ tMs: event.tMs, x: event.x, y: event.y, kind: "click" });
        clicks.push({ tMs: event.tMs, x: event.x, y: event.y });
        break;
      case "hover":
        rawWaypoints.push({ tMs: event.tMs, x: event.x, y: event.y, kind: "hover" });
        break;
      case "focus":
        rawWaypoints.push({
          tMs: event.tMs,
          x: event.targetBox.x + event.targetBox.width / 2,
          y: event.targetBox.y + event.targetBox.height / 2,
          kind: "focus",
        });
        break;
      case "pointer":
        rawWaypoints.push({ tMs: event.tMs, x: event.x, y: event.y, kind: "pointer" });
        break;
      default:
        break;
    }
  }

  // Coalesce redundant pointer lead-in immediately before a click/hover/focus at same spot
  const filtered: CursorWaypoint[] = [];
  for (let i = 0; i < rawWaypoints.length; i += 1) {
    const curr = rawWaypoints[i];
    if (!curr) continue;
    const next = rawWaypoints[i + 1];
    if (
      curr.kind === "pointer" &&
      next &&
      (next.kind === "click" || next.kind === "hover" || next.kind === "focus") &&
      next.tMs - curr.tMs <= 160 &&
      distance2D(curr, next) <= 24
    ) {
      continue;
    }
    filtered.push(curr);
  }

  const vw = telemetry.capture.viewportWidth;
  const vh = telemetry.capture.viewportHeight;

  if (filtered.length === 0) {
    return {
      waypoints: [{ tMs: 0, x: vw * 0.56, y: vh * 0.48, kind: "rest" }],
      clicks,
    };
  }

  const first = filtered[0]!;
  if (first.tMs > 120) {
    // Graceful entrance position near center-right so cursor never jumps from (0,0)
    const startX = clamp(vw * 0.58, 60, vw - 60);
    const startY = clamp(vh * 0.52, 60, vh - 60);
    filtered.unshift({ tMs: 0, x: startX, y: startY, kind: "rest" });
  }

  return { waypoints: filtered, clicks };
}

function buildSegments(
  waypoints: readonly CursorWaypoint[],
  config: CursorPhysicsConfig,
): CursorSegment[] {
  const segments: CursorSegment[] = [];

  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const from = waypoints[i]!;
    const to = waypoints[i + 1]!;
    const dist = distance2D(from, to);
    const availableMs = Math.max(0, to.tMs - from.tMs);

    if (availableMs <= 0) continue;

    const idealTravelMs = computeFittsDurationMs(dist, config.minTravelMs, config.maxTravelMs);
    const travelMs = Math.min(availableMs, idealTravelMs);
    const startMs = to.tMs - travelMs;

    const arcSign: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const { p1, p2 } = buildNaturalArcControlPoints(from, to, config.arcCurvature, arcSign);

    segments.push({
      startMs,
      endMs: to.tMs,
      p0: { x: from.x, y: from.y },
      p1,
      p2,
      p3: { x: to.x, y: to.y },
    });
  }

  return segments;
}

export class CursorEngine {
  private readonly vw: number;
  private readonly vh: number;
  private readonly config: CursorPhysicsConfig;
  private readonly waypoints: readonly CursorWaypoint[];
  private readonly segments: readonly CursorSegment[];
  private readonly clicks: readonly ClickPulse[];

  constructor(telemetry: RollTapeTelemetry, config: CursorPhysicsConfig) {
    this.vw = telemetry.capture.viewportWidth;
    this.vh = telemetry.capture.viewportHeight;
    this.config = config;

    const { waypoints, clicks } = extractCursorWaypoints(telemetry);
    this.waypoints = waypoints;
    this.clicks = clicks;
    this.segments = buildSegments(waypoints, config);
  }

  private samplePosition(tMs: number): Point2D {
    const first = this.waypoints[0]!;
    if (this.segments.length === 0 || tMs <= first.tMs) {
      return { x: first.x, y: first.y };
    }

    for (let i = 0; i < this.segments.length; i += 1) {
      const seg = this.segments[i]!;
      if (tMs < seg.startMs) {
        return { x: seg.p0.x, y: seg.p0.y };
      }
      if (tMs <= seg.endMs) {
        const span = Math.max(1, seg.endMs - seg.startMs);
        const linearT = clamp((tMs - seg.startMs) / span, 0, 1);
        const easedT = humanCursorEase(linearT);
        return cubicBezierPoint(seg.p0, seg.p1, seg.p2, seg.p3, easedT);
      }
    }

    const last = this.waypoints[this.waypoints.length - 1]!;
    return { x: last.x, y: last.y };
  }

  public evaluateFrame(tMs: number, dtMs: number): CursorFrameState {
    if (!this.config.enabled) {
      return {
        x: this.vw * 0.5,
        y: this.vh * 0.5,
        normX: 0.5,
        normY: 0.5,
        visible: false,
        scale: 1,
        tiltDeg: 0,
        clicking: false,
        ripples: [],
      };
    }

    const pos = this.samplePosition(tMs);
    const prevPos = this.samplePosition(Math.max(0, tMs - dtMs));
    const vxPxPerSec = dtMs > 0 ? ((pos.x - prevPos.x) / dtMs) * 1000 : 0;
    const tiltDeg = Math.round(clamp(vxPxPerSec * 0.004, -5, 5) * 100) / 100;

    let scale = 1;
    let clicking = false;
    const ripples: CursorRippleState[] = [];

    for (const click of this.clicks) {
      const elapsed = tMs - click.tMs;
      if (elapsed >= 0 && elapsed <= CLICK_SCALE_DURATION_MS) {
        const p = elapsed / CLICK_SCALE_DURATION_MS;
        // Smooth sine depression 1.0 -> 0.82 -> 1.0
        const dip = Math.sin(p * Math.PI);
        scale = Math.min(scale, 1 - 0.18 * dip);
        clicking = true;
      }
      if (this.config.clickRipple && elapsed >= 0 && elapsed <= CLICK_RIPPLE_DURATION_MS) {
        const progress = elapsed / CLICK_RIPPLE_DURATION_MS;
        const easeOut = 1 - Math.pow(1 - progress, 3);
        ripples.push({
          x: click.x,
          y: click.y,
          normX: clamp(click.x / this.vw, 0, 1),
          normY: clamp(click.y / this.vh, 0, 1),
          progress,
          radiusPx: Math.round(easeOut * MAX_RIPPLE_RADIUS_PX * 100) / 100,
          opacity: Math.round((1 - progress) * 0.68 * 1000) / 1000,
        });
      }
    }

    const clampedX = clamp(pos.x, 0, this.vw);
    const clampedY = clamp(pos.y, 0, this.vh);

    return {
      x: Math.round(clampedX * 100) / 100,
      y: Math.round(clampedY * 100) / 100,
      normX: clamp(clampedX / this.vw, 0, 1),
      normY: clamp(clampedY / this.vh, 0, 1),
      visible: true,
      scale: Math.round(scale * 1000) / 1000,
      tiltDeg,
      clicking,
      ripples,
    };
  }
}
