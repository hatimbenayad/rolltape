import { clamp } from "./bezier.js";

export interface SpringParams {
  stiffness: number;
  damping: number;
  mass: number;
}

export interface Spring1DState {
  value: number;
  velocity: number;
}

/**
 * Sub-stepped semi-implicit Euler 2nd-order spring step for unconditional stability.
 */
export function stepSpring1D(
  state: Spring1DState,
  target: number,
  params: SpringParams,
  dtSec: number,
  subSteps = 2,
): Spring1DState {
  const safeDt = Math.max(0, Math.min(dtSec, 0.05));
  const h = safeDt / subSteps;
  let value = state.value;
  let velocity = state.velocity;

  for (let i = 0; i < subSteps; i += 1) {
    const displacement = value - target;
    const springForce = -params.stiffness * displacement;
    const dampingForce = -params.damping * velocity;
    const accel = (springForce + dampingForce) / params.mass;
    velocity += accel * h;
    value += velocity * h;
  }

  return { value, velocity };
}

/**
 * Strictly clamps normalized camera focal point (focusX, focusY) in [0..1]
 * so a zoomed window of size (1 / scale) never overflows [0..1] edges.
 */
export function clampFocusPoint(
  focusX: number,
  focusY: number,
  scale: number,
): { focusX: number; focusY: number } {
  const safeScale = Math.max(1, scale);
  const halfSpan = 0.5 / safeScale;
  return {
    focusX: clamp(focusX, halfSpan, 1 - halfSpan),
    focusY: clamp(focusY, halfSpan, 1 - halfSpan),
  };
}
