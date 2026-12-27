import type { SceneTransition } from "../schema/index.js";
import { clamp } from "./bezier.js";
import type { TransitionFrameState, TransitionImpulse } from "./types.js";

export interface SceneTransitionSeam {
  tMs: number;
  kind: SceneTransition;
}

export const DEFAULT_TRANSITION_DURATION_MS = 340;

export function createIdentityTransition(): TransitionFrameState {
  return {
    active: false,
    kind: "none",
    offsetXRatio: 0,
    offsetYRatio: 0,
    blurPx: 0,
    scale: 1,
    opacity: 1,
  };
}

export function evaluateTransitionAt(
  seams: readonly SceneTransitionSeam[],
  tMs: number,
  durationMs = DEFAULT_TRANSITION_DURATION_MS,
): TransitionFrameState {
  const half = Math.max(40, durationMs / 2);

  for (const seam of seams) {
    if (seam.kind === "none") continue;
    const delta = tMs - seam.tMs;
    if (Math.abs(delta) > half) continue;

    // p in [-1, 1]: -1 = start of outgoing whip, 0 = exact cut seam, +1 = settled incoming
    const p = clamp(delta / half, -1, 1);
    const bell = Math.pow(Math.cos((p * Math.PI) / 2), 2);
    // Ease magnitude: 0 at edges (±1), 1 at cut seam (0)
    const whipCurve = Math.pow(1 - Math.abs(p), 2);
    const sideSign = p < 0 ? -1 : 1;

    switch (seam.kind) {
      case "whip-left":
        return {
          active: bell > 0.005,
          kind: "whip-left",
          offsetXRatio: Math.round(sideSign * whipCurve * 0.3 * 10_000) / 10_000,
          offsetYRatio: 0,
          blurPx: Math.round(bell * 12 * 100) / 100,
          scale: Math.round((1 + bell * 0.04) * 10_000) / 10_000,
          opacity: Math.round((1 - bell * 0.14) * 1000) / 1000,
        };

      case "whip-up":
        return {
          active: bell > 0.005,
          kind: "whip-up",
          offsetXRatio: 0,
          offsetYRatio: Math.round(sideSign * whipCurve * 0.26 * 10_000) / 10_000,
          blurPx: Math.round(bell * 12 * 100) / 100,
          scale: Math.round((1 + bell * 0.04) * 10_000) / 10_000,
          opacity: Math.round((1 - bell * 0.14) * 1000) / 1000,
        };

      case "blur-zoom":
        return {
          active: bell > 0.005,
          kind: "blur-zoom",
          offsetXRatio: 0,
          offsetYRatio: 0,
          blurPx: Math.round(bell * 14 * 100) / 100,
          scale: Math.round((1 + bell * 0.14) * 10_000) / 10_000,
          opacity: Math.round((1 - bell * 0.28) * 1000) / 1000,
        };

      case "fade":
        return {
          active: bell > 0.005,
          kind: "fade",
          offsetXRatio: 0,
          offsetYRatio: 0,
          blurPx: Math.round(bell * 3 * 100) / 100,
          scale: 1,
          opacity: Math.round((1 - bell * 0.72) * 1000) / 1000,
        };
    }
  }

  return createIdentityTransition();
}

export function solveTransitionTimeline(
  seams: readonly SceneTransitionSeam[],
  fps: number,
  totalFrames: number,
  durationMs = DEFAULT_TRANSITION_DURATION_MS,
): {
  transitionFrames: TransitionFrameState[];
  transitionImpulses: TransitionImpulse[];
} {
  const transitionFrames: TransitionFrameState[] = [];
  for (let frame = 0; frame < totalFrames; frame += 1) {
    const tMs = (frame / fps) * 1000;
    transitionFrames.push(evaluateTransitionAt(seams, tMs, durationMs));
  }

  const transitionImpulses: TransitionImpulse[] = seams
    .filter((s): s is { tMs: number; kind: Exclude<SceneTransition, "none"> } => s.kind !== "none")
    .map((s) => ({
      tMs: Math.round(Math.max(0, s.tMs - durationMs * 0.35)),
      frame: Math.max(0, Math.round(((s.tMs - durationMs * 0.35) / 1000) * fps)),
      kind: s.kind,
    }));

  return { transitionFrames, transitionImpulses };
}
