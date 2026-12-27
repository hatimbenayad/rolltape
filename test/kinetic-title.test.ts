import { describe, expect, it } from "vitest";
import { computeCaretText, computeKineticWordState } from "../src/studio/index.js";

describe("U23 Kinetic Typography Scene Engine", () => {
  it("resolves blur-reveal word stagger smoothly from blurred to razor sharp", () => {
    const start = computeKineticWordState(0, 3, 0.0, "blur-reveal");
    const mid = computeKineticWordState(0, 3, 0.14, "blur-reveal");
    const settled = computeKineticWordState(0, 3, 0.65, "blur-reveal");
    const lastWordEarly = computeKineticWordState(2, 3, 0.1, "blur-reveal");

    expect(start.opacity).toBe(0);
    expect(start.blurPx).toBeGreaterThan(10);
    expect(mid.blurPx).toBeLessThan(start.blurPx);
    expect(settled.opacity).toBe(1);
    expect(settled.blurPx).toBe(0);
    expect(settled.scale).toBe(1);
    expect(lastWordEarly.opacity).toBe(0);
  });

  it("reveals caret-type text progressively with blinking caret", () => {
    const early = computeCaretText("Introducing PulseBoard", 0.05, 3, 60);
    const half = computeCaretText("Introducing PulseBoard", 0.32, 20, 60);
    const done = computeCaretText("Introducing PulseBoard", 0.75, 45, 60);

    expect(early.visibleText).toBe("");
    expect(early.showCaret).toBe(true);
    expect(half.visibleText.length).toBeGreaterThan(5);
    expect(half.visibleText.length).toBeLessThan("Introducing PulseBoard".length);
    expect(done.visibleText).toBe("Introducing PulseBoard");
  });

  it("computes pop spring animation with zero blur", () => {
    const popMid = computeKineticWordState(0, 2, 0.15, "pop");
    const popDone = computeKineticWordState(0, 2, 0.65, "pop");
    expect(popMid.blurPx).toBe(0);
    expect(popDone.scale).toBe(1);
    expect(popDone.opacity).toBe(1);
  });
});
