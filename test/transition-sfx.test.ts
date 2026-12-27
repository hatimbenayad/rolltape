import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  DEFAULT_SAMPLE_RATE,
  buildStudioAudioTrack,
  parseWavPcm,
  synthesizeTitlePop,
  synthesizeTransitionWhip,
  synthesizeZoomWhoosh,
} from "../src/audio/index.js";
import { computeMotionTimeline } from "../src/motion/index.js";
import { SCHEMA_VERSION, parseTelemetry } from "../src/schema/index.js";

function peakAbs(buf: Float32Array, start = 0, end = buf.length): number {
  let max = 0;
  const lo = Math.max(0, start);
  const hi = Math.min(buf.length, end);
  for (let i = lo; i < hi; i += 1) {
    max = Math.max(max, Math.abs(buf[i] ?? 0));
  }
  return max;
}

describe("U27 Procedural Transition Whip-Whoosh & Kinetic Title Pop SFX", () => {
  it("synthesizes deterministic, headroom-safe transition whooshes distinct from zoom whoosh", () => {
    const whipLeftA = synthesizeTransitionWhip(DEFAULT_SAMPLE_RATE, "whip-left");
    const whipLeftB = synthesizeTransitionWhip(DEFAULT_SAMPLE_RATE, "whip-left");
    const whipUp = synthesizeTransitionWhip(DEFAULT_SAMPLE_RATE, "whip-up");
    const blurZoom = synthesizeTransitionWhip(DEFAULT_SAMPLE_RATE, "blur-zoom");
    const fade = synthesizeTransitionWhip(DEFAULT_SAMPLE_RATE, "fade");
    const zoomIn = synthesizeZoomWhoosh(DEFAULT_SAMPLE_RATE, "in");

    expect(whipLeftA).toEqual(whipLeftB);
    expect(whipLeftA.length).not.toBe(zoomIn.length);
    expect(blurZoom.length).toBeGreaterThan(whipLeftA.length);
    expect(whipLeftA).not.toEqual(whipUp);

    for (const clip of [whipLeftA, whipUp, blurZoom, fade]) {
      const peak = peakAbs(clip);
      expect(peak).toBeGreaterThan(0.02);
      expect(peak).toBeLessThan(0.75);
    }
  });

  it("synthesizes warm, deterministic title & outro pops without clipping", () => {
    const titleA = synthesizeTitlePop(DEFAULT_SAMPLE_RATE, "title");
    const titleB = synthesizeTitlePop(DEFAULT_SAMPLE_RATE, "title");
    const outro = synthesizeTitlePop(DEFAULT_SAMPLE_RATE, "outro");

    expect(titleA).toEqual(titleB);
    expect(outro.length).toBeGreaterThan(titleA.length);
    expect(peakAbs(titleA)).toBeGreaterThan(0.05);
    expect(peakAbs(titleA)).toBeLessThan(0.5);
    expect(peakAbs(outro)).toBeGreaterThan(0.05);
    expect(peakAbs(outro)).toBeLessThan(0.5);
  });

  describe("Multi-scene launch audio timeline mixing", () => {
    let tmpDir: string;

    beforeAll(async () => {
      tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u27-"));
    });

    afterAll(async () => {
      await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    });

    it("mixes title pops, whip transitions, and stitched recording clicks at exact timestamps", async () => {
      const telemetry = parseTelemetry({
        version: SCHEMA_VERSION,
        capture: {
          url: "http://localhost:3000",
          viewportWidth: 1280,
          viewportHeight: 720,
          deviceScaleFactor: 2,
          fps: 60,
          durationMs: 1200,
          rawVideoFile: "raw.mp4",
          recordingStartEpochMs: 1_798_325_100_000,
        },
        scenes: [
          {
            id: "scene-0-hook",
            kind: "title",
            title: "Meet PulseBoard",
            durationMs: 1000,
            startMs: 0,
            endMs: 0,
          },
          {
            id: "scene-1-main",
            kind: "recording",
            transition: "whip-left",
            title: "Demo",
            startMs: 0,
            endMs: 1200,
          },
          {
            id: "scene-outro",
            kind: "outro",
            transition: "blur-zoom",
            title: "Try RollTape",
            durationMs: 1000,
            startMs: 1200,
            endMs: 1200,
          },
        ],
        events: [
          {
            type: "click",
            tMs: 500, // maps to 1000 + 500 = 1500ms on stitched timeline
            x: 640,
            y: 360,
            button: "left",
            zoomHint: 1.8,
          },
        ],
      });

      const timeline = computeMotionTimeline(telemetry, { style: "launch", pacing: "launch" });
      const wavPath = path.join(tmpDir, "launch-sfx.wav");
      const result = await buildStudioAudioTrack({
        telemetry,
        timeline,
        outputPath: wavPath,
        config: { audio: "sfx", style: "launch", pacing: "launch" },
      });

      expect(result.durationMs).toBe(3200);
      expect(result.sfxCounts.clicks).toBe(1);
      expect(result.sfxCounts.transitions).toBe(2);
      expect(result.sfxCounts.titlePops).toBe(2);

      const decoded = parseWavPcm(await readFile(wavPath));
      // Zero clipping across the entire stereo master
      expect(peakAbs(decoded.left)).toBeLessThanOrEqual(0.95);
      expect(peakAbs(decoded.right)).toBeLessThanOrEqual(0.95);

      // 1) Hook title pop right at t=0ms
      expect(peakAbs(decoded.left, 0, Math.round(0.1 * DEFAULT_SAMPLE_RATE))).toBeGreaterThan(0.05);

      // 2) Quiet middle of hook title (t=500ms..700ms) before transition whip
      expect(
        peakAbs(
          decoded.left,
          Math.round(0.5 * DEFAULT_SAMPLE_RATE),
          Math.round(0.7 * DEFAULT_SAMPLE_RATE),
        ),
      ).toBeLessThan(0.005);

      // 3) First transition impulse energy
      const trans0Sample = Math.round((timeline.transitionImpulses[0]!.tMs / 1000) * DEFAULT_SAMPLE_RATE);
      expect(
        peakAbs(decoded.left, trans0Sample, trans0Sample + Math.round(0.2 * DEFAULT_SAMPLE_RATE)),
      ).toBeGreaterThan(0.04);

      // 4) Stitched click energy at 1500ms (1000ms hook + 500ms click)
      const clickSample = Math.round(1.5 * DEFAULT_SAMPLE_RATE);
      expect(peakAbs(decoded.left, clickSample, clickSample + 1500)).toBeGreaterThan(0.05);

      // 5) Outro title pop at 2200ms
      const outroSample = Math.round(2.2 * DEFAULT_SAMPLE_RATE);
      expect(peakAbs(decoded.left, outroSample, outroSample + 4000)).toBeGreaterThan(0.05);
    });
  });
});
