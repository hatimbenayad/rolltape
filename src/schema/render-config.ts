import { z } from "zod";
import { RollTapeValidationError } from "./common.js";

export const RenderPresetSchema = z.enum(["16:9", "1:1", "9:16", "gif"]);
export type RenderPreset = z.infer<typeof RenderPresetSchema>;

export const RenderStyleSchema = z.enum(["studio", "launch"]);
export type RenderStyle = z.infer<typeof RenderStyleSchema>;

export const RenderPacingSchema = z.enum(["demo", "launch"]);
export type RenderPacing = z.infer<typeof RenderPacingSchema>;

export const StudioThemeSchema = z.enum([
  "studio-dark",
  "aurora",
  "sunset",
  "slate",
  "minimal-light",
  "apple-clean",
  "pastel-aurora",
  "violet-glow",
]);
export type StudioTheme = z.infer<typeof StudioThemeSchema>;

export const WindowFrameStyleSchema = z.enum([
  "macos-dark",
  "macos-light",
  "minimal",
  "none",
  "iphone-dark",
  "iphone-light",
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
    defaultFocusZoom: z.number().finite().min(1).max(3.2).default(1.55),
    maxZoom: z.number().finite().min(1).max(3.2).default(2.0),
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

export const Camera3DConfigSchema = z.object({
  enabled: z.boolean().default(false),
  perspectivePx: z.number().int().min(600).max(3000).default(1600),
  entrancePitchDeg: z.number().finite().min(-30).max(30).default(10),
  entranceYawDeg: z.number().finite().min(-30).max(30).default(-12),
  clickTiltDeg: z.number().finite().min(0).max(18).default(6),
  sheen: z.boolean().default(true),
});
export type Camera3DConfig = z.infer<typeof Camera3DConfigSchema>;

export const DEFAULT_CAMERA_3D_CONFIG: Camera3DConfig = {
  enabled: false,
  perspectivePx: 1600,
  entrancePitchDeg: 10,
  entranceYawDeg: -12,
  clickTiltDeg: 6,
  sheen: true,
};

export const SpotlightConfigSchema = z.object({
  enabled: z.boolean().default(false),
  dimOpacity: z.number().finite().min(0).max(0.85).default(0.34),
  radiusPaddingPx: z.number().finite().min(0).max(48).default(10),
});
export type SpotlightConfig = z.infer<typeof SpotlightConfigSchema>;

export const DEFAULT_SPOTLIGHT_CONFIG: SpotlightConfig = {
  enabled: false,
  dimOpacity: 0.34,
  radiusPaddingPx: 10,
};

export const BrandPositionSchema = z.enum([
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
]);
export type BrandPosition = z.infer<typeof BrandPositionSchema>;

export const BrandWatermarkConfigSchema = z.object({
  name: z.string().trim().min(1).optional(),
  badge: z.string().trim().min(1).optional(),
  position: BrandPositionSchema.default("top-left"),
});
export type BrandWatermarkConfig = z.infer<typeof BrandWatermarkConfigSchema>;

export const DEFAULT_BRAND_CONFIG: BrandWatermarkConfig = {
  position: "top-left",
};

export const BgmModeSchema = z.enum(["off", "auto", "file"]);
export type BgmMode = z.infer<typeof BgmModeSchema>;

export const BgmConfigSchema = z
  .object({
    mode: BgmModeSchema.default("off"),
    path: z.string().trim().min(1).optional(),
    volume: z.number().finite().min(0).max(1).default(0.24),
    duckDb: z.number().finite().min(-24).max(0).default(-6),
  })
  .superRefine((cfg, ctx) => {
    if (cfg.mode === "file" && !cfg.path) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["path"],
        message: 'BGM file path is required when bgm.mode is "file"',
      });
    }
  });
export type BgmConfig = z.infer<typeof BgmConfigSchema>;

export const DEFAULT_BGM_CONFIG: BgmConfig = {
  mode: "off",
  volume: 0.24,
  duckDb: -6,
};

export const RenderConfigSchema = z.object({
  preset: RenderPresetSchema.default("16:9"),
  style: RenderStyleSchema.default("studio"),
  pacing: RenderPacingSchema.default("demo"),
  theme: StudioThemeSchema.default("studio-dark"),
  windowFrame: WindowFrameStyleSchema.default("macos-dark"),
  audio: AudioModeSchema.default("sfx"),
  ttsProvider: TtsProviderNameSchema.default("silent"),
  voice: z.string().trim().min(1).optional(),
  voiceSpeed: z.number().finite().min(0.6).max(1.6).default(1.05),
  captions: z.boolean().default(true),
  keystrokes: z.boolean().default(true),
  fps: z.number().int().min(15).max(120).default(60),
  paddingRatio: z.number().finite().min(0).max(0.25).default(0.065),
  borderRadiusPx: z.number().finite().min(0).max(40).default(16),
  windowUrl: z.string().trim().min(1).optional(),
  cursor: CursorPhysicsConfigSchema.default(DEFAULT_CURSOR_PHYSICS),
  zoom: ZoomPhysicsConfigSchema.default(DEFAULT_ZOOM_PHYSICS),
  camera3d: Camera3DConfigSchema.default(DEFAULT_CAMERA_3D_CONFIG),
  spotlight: SpotlightConfigSchema.default(DEFAULT_SPOTLIGHT_CONFIG),
  brand: BrandWatermarkConfigSchema.default(DEFAULT_BRAND_CONFIG),
  bgm: BgmConfigSchema.default(DEFAULT_BGM_CONFIG),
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
