import { z } from "zod";
import {
  DEFAULT_VIEWPORT,
  HttpUrlSchema,
  ModifierKeySchema,
  NavigateTargetSchema,
  RollTapeValidationError,
  SCHEMA_VERSION,
  ViewportSchema,
} from "./common.js";

const ZoomLevelSchema = z.number().finite().min(1).max(3.2);
const SettleMsSchema = z.number().int().min(0).max(30_000);

export const SceneKindSchema = z.enum([
  "recording",
  "title",
  "outro",
  "stat",
  "toggle-hero",
  "cta-click",
]);
export type SceneKind = z.infer<typeof SceneKindSchema>;

export const SceneLayoutSchema = z.enum([
  "center",
  "split-left",
  "split-right",
  "headline-top",
  "macro-card",
  "tilted-bleed",
]);
export type SceneLayout = z.infer<typeof SceneLayoutSchema>;

export const SceneOverlayTypeSchema = z.enum([
  "pill",
  "badge",
  "notification",
  "toggle",
  "sparkle",
]);
export type SceneOverlayType = z.infer<typeof SceneOverlayTypeSchema>;

export const SceneOverlayAccentSchema = z.enum(["primary", "danger", "success", "neutral"]);
export type SceneOverlayAccent = z.infer<typeof SceneOverlayAccentSchema>;

export const SceneOverlaySchema = z.object({
  type: SceneOverlayTypeSchema.default("pill"),
  label: z.string().trim().min(1),
  sublabel: z.string().trim().min(1).optional(),
  xPct: z.number().finite().min(0).max(100),
  yPct: z.number().finite().min(0).max(100),
  rotateDeg: z.number().finite().min(-24).max(24).default(0),
  delayMs: z.number().int().min(0).max(8000).default(160),
  accent: SceneOverlayAccentSchema.default("primary"),
});
export type SceneOverlay = z.infer<typeof SceneOverlaySchema>;

export const StatBlockSchema = z.object({
  value: z.number().finite(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  label: z.string().trim().min(1),
  badge: z.string().trim().min(1).optional(),
});
export type StatBlock = z.infer<typeof StatBlockSchema>;

export const ToggleHeroSchema = z.object({
  label: z.string().trim().min(1),
  sublabel: z.string().trim().min(1).optional(),
  initialOn: z.boolean().default(false),
});
export type ToggleHero = z.infer<typeof ToggleHeroSchema>;

export const SceneTransitionSchema = z.enum([
  "none",
  "whip-left",
  "whip-up",
  "blur-zoom",
  "fade",
]);
export type SceneTransition = z.infer<typeof SceneTransitionSchema>;

export const TitleAnimationSchema = z.enum(["blur-reveal", "caret-type", "pop"]);
export type TitleAnimation = z.infer<typeof TitleAnimationSchema>;

export const ClickStepSchema = z.object({
  action: z.literal("click"),
  selector: z.string().trim().min(1, "Selector must be non-empty"),
  label: z.string().trim().min(1).optional(),
  zoom: ZoomLevelSchema.optional(),
  spotlight: z.boolean().optional(),
  settleMs: SettleMsSchema.default(400),
});

export const TypeStepSchema = z.object({
  action: z.literal("type"),
  selector: z.string().trim().min(1, "Selector must be non-empty"),
  text: z.string(),
  delayMs: z.number().int().min(0).max(500).default(45),
  clear: z.boolean().default(false),
  zoom: ZoomLevelSchema.optional(),
  spotlight: z.boolean().optional(),
  settleMs: SettleMsSchema.default(350),
});

export const HoverStepSchema = z.object({
  action: z.literal("hover"),
  selector: z.string().trim().min(1, "Selector must be non-empty"),
  label: z.string().trim().min(1).optional(),
  zoom: ZoomLevelSchema.optional(),
  spotlight: z.boolean().optional(),
  durationMs: z.number().int().min(0).max(10_000).default(450),
});

export const ScrollStepSchema = z.object({
  action: z.literal("scroll"),
  deltaX: z.number().finite().default(0),
  deltaY: z.number().finite(),
  selector: z.string().trim().min(1).optional(),
  smooth: z.boolean().default(true),
  settleMs: SettleMsSchema.default(400),
});

export const PressStepSchema = z.object({
  action: z.literal("press"),
  key: z.string().trim().min(1, "Key must be non-empty"),
  modifiers: z.array(ModifierKeySchema).default([]),
  settleMs: SettleMsSchema.default(350),
});

export const WaitStepSchema = z.object({
  action: z.literal("wait"),
  ms: z.number().int().min(0).max(60_000),
});

export const NavigateStepSchema = z.object({
  action: z.literal("navigate"),
  url: NavigateTargetSchema,
  waitUntil: z.enum(["load", "domcontentloaded", "networkidle"]).default("networkidle"),
  settleMs: SettleMsSchema.default(500),
});

export const PlanStepSchema = z.discriminatedUnion("action", [
  ClickStepSchema,
  TypeStepSchema,
  HoverStepSchema,
  ScrollStepSchema,
  PressStepSchema,
  WaitStepSchema,
  NavigateStepSchema,
]);
export type PlanStep = z.infer<typeof PlanStepSchema>;

export const SceneCameraSchema = z.object({
  defaultZoom: z.number().finite().min(1).max(3.2).default(1.0),
  focusZoom: z.number().finite().min(1).max(3.2).default(1.55),
});
export type SceneCamera = z.infer<typeof SceneCameraSchema>;

export const DEFAULT_SCENE_CAMERA: SceneCamera = {
  defaultZoom: 1.0,
  focusZoom: 1.55,
};

export const PlanSceneSchema = z
  .object({
    id: z.string().trim().min(1, "Scene id must be non-empty"),
    kind: SceneKindSchema.default("recording"),
    title: z.string().trim().min(1, "Scene title must be non-empty"),
    layout: SceneLayoutSchema.default("center"),
    transition: SceneTransitionSchema.default("none"),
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
    camera: SceneCameraSchema.default(DEFAULT_SCENE_CAMERA),
    steps: z.array(PlanStepSchema).default([]),
  })
  .superRefine((scene, ctx) => {
    if (scene.kind === "recording" && scene.steps.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["steps"],
        message: "Recording scenes must contain at least one step",
      });
    }
  });
export type PlanScene = z.infer<typeof PlanSceneSchema>;

export const PlanMetaSchema = z.object({
  title: z.string().trim().min(1, "Plan title must be non-empty"),
  url: HttpUrlSchema,
  generatedAt: z.string().datetime().optional(),
  planner: z.enum(["deterministic", "ai-refined", "manual"]).default("deterministic"),
});
export type PlanMeta = z.infer<typeof PlanMetaSchema>;

export const RollTapePlanSchema = z
  .object({
    version: z.literal(SCHEMA_VERSION),
    meta: PlanMetaSchema,
    viewport: ViewportSchema.default(DEFAULT_VIEWPORT),
    scenes: z.array(PlanSceneSchema).min(1, "Plan must contain at least one scene"),
  })
  .superRefine((plan, ctx) => {
    const seen = new Set<string>();
    plan.scenes.forEach((scene, index) => {
      if (seen.has(scene.id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["scenes", index, "id"],
          message: `Duplicate scene id "${scene.id}"`,
        });
      }
      seen.add(scene.id);
    });
  });

export type RollTapePlan = z.infer<typeof RollTapePlanSchema>;

export function safeParsePlan(input: unknown) {
  return RollTapePlanSchema.safeParse(input);
}

export function parsePlan(input: unknown): RollTapePlan {
  const result = RollTapePlanSchema.safeParse(input);
  if (!result.success) {
    throw new RollTapeValidationError("rolltape.plan.json", result.error);
  }
  return result.data;
}
