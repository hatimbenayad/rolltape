import { z } from "zod";
import {
  BoundingBoxSchema,
  HttpUrlSchema,
  ModifierKeySchema,
  RollTapeValidationError,
  SCHEMA_VERSION,
} from "./common.js";
import {
  SceneKindSchema,
  SceneLayoutSchema,
  SceneOverlaySchema,
  SceneTransitionSchema,
  StatBlockSchema,
  TitleAnimationSchema,
  ToggleHeroSchema,
} from "./plan.js";

const TimestampMsSchema = z.number().finite().min(0);
const ZoomHintSchema = z.number().finite().min(1).max(3.2);

export const SceneTelemetryEventSchema = z.object({
  type: z.literal("scene"),
  tMs: TimestampMsSchema,
  sceneId: z.string().trim().min(1),
});

export const PointerTelemetryEventSchema = z.object({
  type: z.literal("pointer"),
  tMs: TimestampMsSchema,
  x: z.number().finite(),
  y: z.number().finite(),
});

export const ClickTelemetryEventSchema = z.object({
  type: z.literal("click"),
  tMs: TimestampMsSchema,
  x: z.number().finite(),
  y: z.number().finite(),
  button: z.enum(["left", "right", "middle"]).default("left"),
  selector: z.string().trim().min(1).optional(),
  label: z.string().trim().min(1).optional(),
  targetBox: BoundingBoxSchema.optional(),
  zoomHint: ZoomHintSchema.optional(),
  spotlight: z.boolean().optional(),
});

export const HoverTelemetryEventSchema = z.object({
  type: z.literal("hover"),
  tMs: TimestampMsSchema,
  x: z.number().finite(),
  y: z.number().finite(),
  selector: z.string().trim().min(1).optional(),
  label: z.string().trim().min(1).optional(),
  targetBox: BoundingBoxSchema.optional(),
  zoomHint: ZoomHintSchema.optional(),
  spotlight: z.boolean().optional(),
});

export const KeyTelemetryEventSchema = z.object({
  type: z.literal("key"),
  tMs: TimestampMsSchema,
  key: z.string().min(1),
  display: z.string().min(1),
  modifiers: z.array(ModifierKeySchema).default([]),
  isTyping: z.boolean().default(true),
});

export const ScrollTelemetryEventSchema = z.object({
  type: z.literal("scroll"),
  tMs: TimestampMsSchema,
  scrollX: z.number().finite(),
  scrollY: z.number().finite(),
  deltaX: z.number().finite(),
  deltaY: z.number().finite(),
});

export const FocusTelemetryEventSchema = z.object({
  type: z.literal("focus"),
  tMs: TimestampMsSchema,
  selector: z.string().trim().min(1).optional(),
  targetBox: BoundingBoxSchema,
  zoomHint: ZoomHintSchema.optional(),
  spotlight: z.boolean().optional(),
});

export const TelemetryEventSchema = z.discriminatedUnion("type", [
  SceneTelemetryEventSchema,
  PointerTelemetryEventSchema,
  ClickTelemetryEventSchema,
  HoverTelemetryEventSchema,
  KeyTelemetryEventSchema,
  ScrollTelemetryEventSchema,
  FocusTelemetryEventSchema,
]);
export type TelemetryEvent = z.infer<typeof TelemetryEventSchema>;

export const TelemetrySceneMarkerSchema = z
  .object({
    id: z.string().trim().min(1),
    kind: SceneKindSchema.optional(),
    layout: SceneLayoutSchema.optional(),
    transition: SceneTransitionSchema.optional(),
    title: z.string().trim().min(1),
    headline: z.string().trim().min(1).optional(),
    accentWord: z.string().trim().min(1).optional(),
    subtitle: z.string().trim().min(1).optional(),
    ctaLabel: z.string().trim().min(1).optional(),
    titleAnimation: TitleAnimationSchema.optional(),
    durationMs: z.number().int().min(400).max(15_000).optional(),
    caption: z.string().trim().min(1).optional(),
    narration: z.string().trim().min(1).optional(),
    overlays: z.array(SceneOverlaySchema).max(12).optional(),
    stat: StatBlockSchema.optional(),
    toggleHero: ToggleHeroSchema.optional(),
    startMs: TimestampMsSchema,
    endMs: TimestampMsSchema,
  })
  .superRefine((scene, ctx) => {
    if (scene.endMs < scene.startMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endMs"],
        message: `Scene endMs (${scene.endMs}) must be >= startMs (${scene.startMs})`,
      });
    }
  });
export type TelemetrySceneMarker = z.infer<typeof TelemetrySceneMarkerSchema>;

export const TelemetryCaptureSchema = z.object({
  url: HttpUrlSchema,
  viewportWidth: z.number().int().min(320).max(3840),
  viewportHeight: z.number().int().min(320).max(2160),
  deviceScaleFactor: z.number().min(1).max(3).default(2),
  fps: z.number().int().min(15).max(120).default(60),
  durationMs: z.number().finite().positive("Capture durationMs must be > 0"),
  rawVideoFile: z.string().trim().min(1, "rawVideoFile must be non-empty"),
  recordingStartEpochMs: z.number().int().nonnegative(),
});
export type TelemetryCapture = z.infer<typeof TelemetryCaptureSchema>;

export const RollTapeTelemetrySchema = z
  .object({
    version: z.literal(SCHEMA_VERSION),
    capture: TelemetryCaptureSchema,
    scenes: z.array(TelemetrySceneMarkerSchema),
    events: z.array(TelemetryEventSchema),
  })
  .superRefine((telemetry, ctx) => {
    for (let i = 1; i < telemetry.events.length; i += 1) {
      const prev = telemetry.events[i - 1];
      const curr = telemetry.events[i];
      if (prev && curr && curr.tMs < prev.tMs) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["events", i, "tMs"],
          message: `Event timestamp (${curr.tMs}ms) must be >= previous event timestamp (${prev.tMs}ms)`,
        });
      }
    }
  });

export type RollTapeTelemetry = z.infer<typeof RollTapeTelemetrySchema>;

export function safeParseTelemetry(input: unknown) {
  return RollTapeTelemetrySchema.safeParse(input);
}

export function parseTelemetry(input: unknown): RollTapeTelemetry {
  const result = RollTapeTelemetrySchema.safeParse(input);
  if (!result.success) {
    throw new RollTapeValidationError("telemetry.json", result.error);
  }
  return result.data;
}
