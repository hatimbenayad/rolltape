import { describe, expect, it } from "vitest";
import {
  createIdentityTransition,
  evaluateTransitionAt,
  solveTransitionTimeline,
} from "../src/motion/index.js";

describe("U20 Directional Whip-Pan & Blur-Zoom Transition Physics", () => {
  it("returns exact identity outside seam windows and for 'none' seams", () => {
    const seams = [
      { tMs: 1000, kind: "none" as const },
      { tMs: 2500, kind: "whip-left" as const },
    ];
    expect(evaluateTransitionAt(seams, 1000)).toEqual(createIdentityTransition());
    expect(evaluateTransitionAt(seams, 1800)).toEqual(createIdentityTransition());
    expect(evaluateTransitionAt(seams, 3200)).toEqual(createIdentityTransition());
  });

  it("evaluates peak blur, directional slide, and emits impulses for whip-left, whip-up, blur-zoom, and fade", () => {
    const seams = [
      { tMs: 1000, kind: "whip-left" as const },
      { tMs: 2000, kind: "whip-up" as const },
      { tMs: 3000, kind: "blur-zoom" as const },
      { tMs: 4000, kind: "fade" as const },
    ];

    const { transitionFrames, transitionImpulses } = solveTransitionTimeline(seams, 60, 300);
    expect(transitionFrames).toHaveLength(300);
    expect(transitionImpulses).toHaveLength(4);
    expect(transitionImpulses.map((i) => i.kind)).toEqual([
      "whip-left",
      "whip-up",
      "blur-zoom",
      "fade",
    ]);

    // Before/after whip-left seam: opposite X offsets and high blur at seam
    const whipBefore = evaluateTransitionAt(seams, 960);
    const whipAfter = evaluateTransitionAt(seams, 1040);
    expect(whipBefore.offsetXRatio).toBeLessThan(0);
    expect(whipAfter.offsetXRatio).toBeGreaterThan(0);
    expect(whipBefore.blurPx).toBeGreaterThan(5);

    // whip-up shifts Y
    const whipUpAfter = evaluateTransitionAt(seams, 2040);
    expect(whipUpAfter.offsetYRatio).toBeGreaterThan(0);

    // blur-zoom peaks scale > 1.1 and blur > 10px at seam
    const blurZoomPeak = evaluateTransitionAt(seams, 3000);
    expect(blurZoomPeak.scale).toBeGreaterThan(1.1);
    expect(blurZoomPeak.blurPx).toBeGreaterThan(10);

    // fade dips opacity
    const fadePeak = evaluateTransitionAt(seams, 4000);
    expect(fadePeak.opacity).toBeLessThan(0.4);

    // Determinism & zero NaNs
    for (const f of transitionFrames) {
      expect(Number.isFinite(f.offsetXRatio)).toBe(true);
      expect(Number.isFinite(f.offsetYRatio)).toBe(true);
      expect(Number.isFinite(f.blurPx)).toBe(true);
      expect(Number.isFinite(f.scale)).toBe(true);
      expect(Number.isFinite(f.opacity)).toBe(true);
    }
  });
});
