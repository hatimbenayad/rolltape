import type { Point2D } from "./types.js";

export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/**
 * Asymmetric smooth human cursor easing:
 * gentle acceleration out of rest, brisk mid-travel, cushioned magnetic arrival.
 */
export function humanCursorEase(rawT: number): number {
  const t = clamp(rawT, 0, 1);
  if (t === 0 || t === 1) return t;
  // Blend easeInOutCubic with soft easeOutQuint tail for organic arrival
  const cubic = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const outQuint = 1 - Math.pow(1 - t, 5);
  return lerp(cubic, outQuint, 0.35 * t);
}

export function computeFittsDurationMs(
  distancePx: number,
  minTravelMs: number,
  maxTravelMs: number,
): number {
  if (distancePx <= 2) return minTravelMs;
  const raw = 180 + 105 * Math.log2(1 + distancePx / 42);
  return Math.round(clamp(raw, minTravelMs, maxTravelMs));
}

export function cubicBezierPoint(
  p0: Point2D,
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
  rawT: number,
): Point2D {
  const t = clamp(rawT, 0, 1);
  const inv = 1 - t;
  const inv2 = inv * inv;
  const inv3 = inv2 * inv;
  const t2 = t * t;
  const t3 = t2 * t;

  return {
    x: inv3 * p0.x + 3 * inv2 * t * p1.x + 3 * inv * t2 * p2.x + t3 * p3.x,
    y: inv3 * p0.y + 3 * inv2 * t * p1.y + 3 * inv * t2 * p2.y + t3 * p3.y,
  };
}

export function buildNaturalArcControlPoints(
  p0: Point2D,
  p3: Point2D,
  arcCurvature: number,
  arcSign: 1 | -1,
): { p1: Point2D; p2: Point2D } {
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 4 || arcCurvature <= 0) {
    return {
      p1: { x: lerp(p0.x, p3.x, 0.33), y: lerp(p0.y, p3.y, 0.33) },
      p2: { x: lerp(p0.x, p3.x, 0.67), y: lerp(p0.y, p3.y, 0.67) },
    };
  }

  // Unit perpendicular vector rotated 90 degrees
  const nx = (-dy / dist) * arcSign;
  const ny = (dx / dist) * arcSign;
  const offset = Math.min(dist * arcCurvature, 120);

  return {
    p1: {
      x: lerp(p0.x, p3.x, 0.3) + nx * offset,
      y: lerp(p0.y, p3.y, 0.3) + ny * offset,
    },
    p2: {
      x: lerp(p0.x, p3.x, 0.72) + nx * (offset * 0.65),
      y: lerp(p0.y, p3.y, 0.72) + ny * (offset * 0.65),
    },
  };
}
