import { z } from "zod";
import { RollTapeValidationError } from "./common.js";

export const RenderPresetSchema = z.enum(["16:9", "1:1", "9:16", "gif"]);
export type RenderPreset = z.infer<typeof RenderPresetSchema>;

export const StudioThemeSchema = z.enum([
  "studio-dark",
  "aurora",
  "sunset",
  "slate",
  "minimal-light",
]);
export type StudioTheme = z.infer<typeof StudioThemeSchema>;

export const WindowFrameStyleSchema = z.enum([
  "macos-dark",
  "macos-light",
  "minimal",
  "none",
]);
export type WindowFrameStyle = z.infer<typeof WindowFrameStyleSchema>;

export const AudioModeSchema = z.enum(["off", "sfx", "tts"]);
export type AudioMode = z.infer<typeof AudioModeSchema>;

export const TtsProviderNameSchema = z.enum(["silent", "kokoro", "edge-tts"]);
export type TtsProviderName = z.infer<typeof TtsProviderNameSchema>;

export const CursorPhysicsConfigSchema = z
  .object({
    enabled: z.boolean().default(true),
    sizePx: z.number().finite().min(12).max(64).default(26),
    clickRipple: z.boolean().default(true),
    arcCurvature: z.number().finite().min(0).max(0.5).default(0.16),
    minTravelMs: z.number().int().min(80).max(1500).default(240),
    maxTravelMs: z.number().int().min(120).max(2500).default(720),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.maxTravelMs < cfg.minTravelMs) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxTravelMs"],
        message: `maxTravelMs (${cfg.maxTravelMs}) must be >= minTravelMs (${cfg.minTravelMs})`,
      });
    }
  });
export type CursorPhysicsConfig = z.infer<typeof CursorPhysicsConfigSchema>;

export const DEFAULT_CURSOR_PHYSICS: CursorPhysicsConfig = {
  enabled: true,
  sizePx: 26,
  clickRipple: true,
  arcCurvature: 0.16,
  minTravelMs: 240,
  maxTravelMs: 720,
};

export const ZoomPhysicsConfigSchema = z
  .object({
    enabled: z.boolean().default(true),
    defaultFocusZoom: z.number().finite().min(1).max(2.5).default(1.55),
    maxZoom: z.number().finite().min(1).max(2.5).default(2.0),
    stiffness: z.number().finite().min(20).max(500).default(140),
    damping: z.number().finite().min(5).max(100).default(22),
    mass: z.number().finite().min(0.2).max(5).default(1),
    holdMs: z.number().int().min(200).max(5000).default(1100),
    mergeWindowMs: z.number().int().min(200).max(5000).default(1400),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.maxZoom < cfg.defaultFocusZoom) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxZoom"],
        message: `maxZoom (${cfg.maxZoom}) must be >= defaultFocusZoom (${cfg.defaultFocusZoom})`,
      });
    }
  });
export type ZoomPhysicsConfig = z.infer<typeof ZoomPhysicsConfigSchema>;

export const DEFAULT_ZOOM_PHYSICS: ZoomPhysicsConfig = {
  enabled: true,
  defaultFocusZoom: 1.55,
  maxZoom: 2.0,
  stiffness: 140,
  damping: 22,
  mass: 1,
  holdMs: 1100,
  mergeWindowMs: 1400,
};

export const RenderConfigSchema = z.object({
  preset: RenderPresetSchema.default("16:9"),
  theme: StudioThemeSchema.default("studio-dark"),
  windowFrame: WindowFrameStyleSchema.default("macos-dark"),
  audio: AudioModeSchema.default("sfx"),
  ttsProvider: TtsProviderNameSchema.default("silent"),
  captions: z.boolean().default(true),
  keystrokes: z.boolean().default(true),
  fps: z.number().int().min(15).max(120).default(60),
  paddingRatio: z.number().finite().min(0).max(0.25).default(0.065),
  borderRadiusPx: z.number().finite().min(0).max(40).default(16),
  windowUrl: z.string().trim().min(1).optional(),
  cursor: CursorPhysicsConfigSchema.default(DEFAULT_CURSOR_PHYSICS),
  zoom: ZoomPhysicsConfigSchema.default(DEFAULT_ZOOM_PHYSICS),
});
export type RenderConfig = z.infer<typeof RenderConfigSchema>;

export const DEFAULT_RENDER_CONFIG: RenderConfig = RenderConfigSchema.parse({});

export function safeParseRenderConfig(input: unknown = {}) {
  return RenderConfigSchema.safeParse(input);
}

export function parseRenderConfig(input: unknown = {}): RenderConfig {
  const result = RenderConfigSchema.safeParse(input);
  if (!result.success) {
    throw new RollTapeValidationError("render-config", result.error);
  }
  return result.data;
}
