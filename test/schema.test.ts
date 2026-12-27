import { describe, expect, it } from "vitest";
import {
  DEFAULT_RENDER_CONFIG,
  DEFAULT_VIEWPORT,
  RollTapeValidationError,
  SCHEMA_VERSION,
  parsePlan,
  parseRenderConfig,
  parseTelemetry,
  safeParsePlan,
  safeParseRenderConfig,
  safeParseTelemetry,
  serializeStableJson,
} from "../src/schema/index.js";

const validPlanFixture = {
  version: SCHEMA_VERSION,
  meta: {
    title: "PulseBoard Demo",
    url: "http://localhost:3000",
    generatedAt: "2026-12-26T23:55:00.000Z",
    planner: "deterministic",
  },
  scenes: [
    {
      id: "scene-1-intro",
      title: "Overview",
      caption: "Meet PulseBoard",
      steps: [
        { action: "wait", ms: 600 },
        { action: "click", selector: "[data-testid='new-task']", label: "New Task", zoom: 1.6 },
        { action: "type", selector: "input[name='title']", text: "Ship 60fps demo" },
        { action: "press", key: "Enter" },
        { action: "hover", selector: ".task-card" },
        { action: "scroll", deltaY: 320 },
        { action: "navigate", url: "/settings" },
      ],
    },
  ],
};

const validTelemetryFixture = {
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    durationMs: 8200,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 1_798_325_100_000,
  },
  scenes: [
    {
      id: "scene-1-intro",
      title: "Overview",
      caption: "Meet PulseBoard",
      startMs: 0,
      endMs: 8200,
    },
  ],
  events: [
    { type: "scene", tMs: 0, sceneId: "scene-1-intro" },
    { type: "pointer", tMs: 420, x: 400, y: 200 },
    {
      type: "click",
      tMs: 900,
      x: 1120,
      y: 140,
      selector: "[data-testid='new-task']",
      targetBox: { x: 1060, y: 120, width: 120, height: 40 },
      zoomHint: 1.65,
    },
    {
      type: "focus",
      tMs: 1250,
      selector: "input[name='title']",
      targetBox: { x: 420, y: 260, width: 480, height: 44 },
    },
    { type: "key", tMs: 1320, key: "S", display: "S" },
    { type: "hover", tMs: 2400, x: 640, y: 420, label: "Task Card" },
    { type: "scroll", tMs: 3100, scrollX: 0, scrollY: 320, deltaX: 0, deltaY: 320 },
  ],
};

describe("RollTapePlanSchema (rolltape.plan.json)", () => {
  it("parses a valid plan and applies defaults cleanly", () => {
    const plan = parsePlan(validPlanFixture);
    expect(plan.version).toBe("1.0");
    expect(plan.viewport).toEqual(DEFAULT_VIEWPORT);
    expect(plan.scenes[0]?.camera).toEqual({ defaultZoom: 1.0, focusZoom: 1.55 });
    expect(plan.scenes[0]?.steps[1]).toMatchObject({ action: "click", settleMs: 400 });
    expect(plan.scenes[0]?.steps[2]).toMatchObject({ action: "type", delayMs: 45, clear: false });
    expect(plan.scenes[0]?.steps[3]).toMatchObject({ action: "press", modifiers: [] });
  });

  it("supports round-trip deterministic JSON serialization", () => {
    const plan = parsePlan(validPlanFixture);
    const json1 = serializeStableJson(plan);
    const json2 = serializeStableJson(parsePlan(JSON.parse(json1)));
    expect(json1).toBe(json2);
    expect(json1.endsWith("\n")).toBe(true);
  });

  it("rejects non-http(s) URLs and duplicate scene IDs", () => {
    const badUrl = safeParsePlan({
      ...validPlanFixture,
      meta: { ...validPlanFixture.meta, url: "file:///etc/passwd" },
    });
    expect(badUrl.success).toBe(false);

    const duplicateIds = safeParsePlan({
      ...validPlanFixture,
      scenes: [validPlanFixture.scenes[0], validPlanFixture.scenes[0]],
    });
    expect(duplicateIds.success).toBe(false);
    if (!duplicateIds.success) {
      expect(duplicateIds.error.issues[0]?.message).toContain("Duplicate scene id");
    }
  });

  it("throws formatted RollTapeValidationError with exact paths on invalid plan", () => {
    expect(() =>
      parsePlan({
        version: "1.0",
        meta: { title: "Bad", url: "http://localhost:3000" },
        scenes: [{ id: "s1", title: "Empty", steps: [{ action: "click", selector: "   " }] }],
      }),
    ).toThrow(RollTapeValidationError);

    try {
      parsePlan({
        version: "1.0",
        meta: { title: "Bad", url: "http://localhost:3000" },
        scenes: [{ id: "s1", title: "Empty", steps: [{ action: "click", selector: "" }] }],
      });
    } catch (err) {
      expect(err).toBeInstanceOf(RollTapeValidationError);
      const validationErr = err as RollTapeValidationError;
      expect(validationErr.message).toContain("Invalid rolltape.plan.json:");
      expect(validationErr.message).toContain("scenes.0.steps.0.selector");
    }
  });
});

describe("RollTapeTelemetrySchema (telemetry.json)", () => {
  it("parses valid telemetry across all 7 event variants", () => {
    const telemetry = parseTelemetry(validTelemetryFixture);
    expect(telemetry.capture.fps).toBe(60);
    expect(telemetry.capture.deviceScaleFactor).toBe(2);
    expect(telemetry.events).toHaveLength(7);
    expect(telemetry.events[2]).toMatchObject({ type: "click", button: "left" });
    expect(telemetry.events[4]).toMatchObject({ type: "key", modifiers: [], isTyping: true });
  });

  it("rejects non-monotonic timestamps and inverted scene bounds", () => {
    const outOfOrder = safeParseTelemetry({
      ...validTelemetryFixture,
      events: [
        { type: "pointer", tMs: 500, x: 10, y: 10 },
        { type: "pointer", tMs: 250, x: 20, y: 20 },
      ],
    });
    expect(outOfOrder.success).toBe(false);
    if (!outOfOrder.success) {
      expect(outOfOrder.error.issues[0]?.path).toEqual(["events", 1, "tMs"]);
    }

    const invertedScene = safeParseTelemetry({
      ...validTelemetryFixture,
      scenes: [{ id: "s1", title: "Bad Span", startMs: 1000, endMs: 500 }],
    });
    expect(invertedScene.success).toBe(false);
  });

  it("rejects non-positive capture durationMs", () => {
    const badCapture = safeParseTelemetry({
      ...validTelemetryFixture,
      capture: { ...validTelemetryFixture.capture, durationMs: 0 },
    });
    expect(badCapture.success).toBe(false);
  });
});

describe("RenderConfigSchema", () => {
  it("provides Screen Studio defaults when invoked with empty object", () => {
    const cfg = parseRenderConfig();
    expect(cfg).toEqual(DEFAULT_RENDER_CONFIG);
    expect(cfg.preset).toBe("16:9");
    expect(cfg.theme).toBe("studio-dark");
    expect(cfg.windowFrame).toBe("macos-dark");
    expect(cfg.audio).toBe("sfx");
    expect(cfg.ttsProvider).toBe("silent");
    expect(cfg.fps).toBe(60);
  });

  it("accepts overrides and rejects inconsistent physics bounds", () => {
    const custom = parseRenderConfig({
      preset: "gif",
      theme: "aurora",
      audio: "off",
      zoom: { defaultFocusZoom: 1.4, maxZoom: 1.8 },
    });
    expect(custom.preset).toBe("gif");
    expect(custom.theme).toBe("aurora");
    expect(custom.zoom.defaultFocusZoom).toBe(1.4);

    const badZoom = safeParseRenderConfig({
      zoom: { defaultFocusZoom: 1.9, maxZoom: 1.4 },
    });
    expect(badZoom.success).toBe(false);

    const badCursor = safeParseRenderConfig({
      cursor: { minTravelMs: 800, maxTravelMs: 300 },
    });
    expect(badCursor.success).toBe(false);
  });
});
