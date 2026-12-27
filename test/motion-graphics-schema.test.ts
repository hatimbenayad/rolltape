import { describe, expect, it } from "vitest";
import { computeMotionTimeline } from "../src/motion/index.js";
import { SCHEMA_VERSION, parsePlan, parseTelemetry } from "../src/schema/index.js";

describe("U37 Motion Graphics Schema (overlays, stat/toggle/cta scenes, macro-card/tilted-bleed) & 3D Drift", () => {
  it("parses plans with overlays, stat, toggle-hero, cta-click, macro-card, and tilted-bleed", () => {
    const plan = parsePlan({
      version: SCHEMA_VERSION,
      meta: { title: "Supabase", url: "https://supabase.com" },
      scenes: [
        {
          id: "s-stat",
          kind: "stat",
          title: "116K Stars",
          durationMs: 1800,
          stat: { value: 116300, suffix: "+", label: "GitHub Stars", badge: "Open Source" },
          overlays: [
            { type: "badge", label: "Postgres 17", xPct: 76, yPct: 24, rotateDeg: 8, accent: "danger" },
            { type: "sparkle", label: "✨", xPct: 22, yPct: 30 },
          ],
        },
        {
          id: "s-toggle",
          kind: "toggle-hero",
          title: "Instant RLS",
          headline: "Built-in Row Level Security",
          durationMs: 2000,
          toggleHero: { label: "Row Level Security", sublabel: "Postgres Policies" },
        },
        {
          id: "s-macro",
          kind: "recording",
          layout: "macro-card",
          transition: "whip-left",
          title: "Database",
          steps: [{ action: "wait", ms: 500 }],
        },
        {
          id: "s-bleed",
          kind: "recording",
          layout: "tilted-bleed",
          transition: "whip-up",
          title: "Scale",
          steps: [{ action: "wait", ms: 500 }],
        },
        {
          id: "s-cta",
          kind: "cta-click",
          title: "Start Now",
          headline: "Build in a weekend.",
          ctaLabel: "Start your project",
          durationMs: 2000,
        },
      ],
    });

    expect(plan.scenes).toHaveLength(5);
    expect(plan.scenes[0]?.overlays).toHaveLength(2);
    expect(plan.scenes[0]?.stat?.value).toBe(116300);
    expect(plan.scenes[1]?.toggleHero?.label).toBe("Row Level Security");
  });

  it("emits interactionImpulses and continuous 3D dolly drift on macro-card & tilted-bleed", () => {
    const telemetry = parseTelemetry({
      version: SCHEMA_VERSION,
      capture: {
        url: "https://supabase.com",
        viewportWidth: 1440,
        viewportHeight: 900,
        deviceScaleFactor: 2,
        fps: 30,
        durationMs: 1200,
        rawVideoFile: "raw.mp4",
        recordingStartEpochMs: 1_798_325_100_000,
      },
      scenes: [
        {
          id: "s-stat",
          kind: "stat",
          title: "116K Stars",
          durationMs: 1000,
          stat: { value: 116300, suffix: "+", label: "GitHub Stars" },
          startMs: 0,
          endMs: 0,
        },
        {
          id: "s-bleed",
          kind: "recording",
          layout: "tilted-bleed",
          transition: "whip-left",
          title: "Live App",
          startMs: 0,
          endMs: 1200,
        },
        {
          id: "s-toggle",
          kind: "toggle-hero",
          transition: "whip-up",
          title: "Toggle",
          durationMs: 1000,
          toggleHero: { label: "Enable Edge" },
          startMs: 1200,
          endMs: 1200,
        },
        {
          id: "s-cta",
          kind: "cta-click",
          transition: "fade",
          title: "CTA",
          ctaLabel: "Try Free",
          durationMs: 1000,
          startMs: 1200,
          endMs: 1200,
        },
      ],
      events: [],
    });

    const timeline = computeMotionTimeline(telemetry, {
      fps: 30,
      style: "launch",
      pacing: "launch",
      camera3d: {
        enabled: true,
        perspectivePx: 1400,
        entrancePitchDeg: 10,
        entranceYawDeg: -10,
        clickTiltDeg: 6,
        sheen: true,
      },
    });

    expect(timeline.interactionImpulses.map((i) => i.kind)).toEqual([
      "stat-pop",
      "toggle",
      "click",
    ]);

    const bleedFrames = timeline.frames.filter((f) => f.scene.id === "s-bleed");
    expect(bleedFrames.length).toBeGreaterThan(10);
    const first = bleedFrames[0]!;
    const last = bleedFrames[bleedFrames.length - 1]!;
    // Continuous 3D glide & zoom drift across tilted-bleed scene
    expect(last.camera3d.rotateYDeg).not.toBe(first.camera3d.rotateYDeg);
    expect(last.camera.scale).toBeGreaterThan(first.camera.scale);
  });
});
