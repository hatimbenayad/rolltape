import type { Camera3DFrameState, MotionTimeline } from "../motion/index.js";
import type { MediaProbeResult } from "../record/index.js";
import type {
  RenderConfig,
  RollTapeTelemetry,
  SceneKind,
  SceneLayout,
} from "../schema/index.js";

export interface RollTapeCompositionProps {
  videoUrl: string;
  audioUrl?: string;
  telemetry: RollTapeTelemetry;
  config: RenderConfig;
  timeline: MotionTimeline;
  windowUrlDisplay: string;
}

export interface RenderVideoOptions {
  rawVideoPath: string;
  telemetry: RollTapeTelemetry;
  outputPath: string;
  config?: Partial<RenderConfig>;
  audioPath?: string;
  onProgress?: (progress: number) => void;
  concurrency?: number;
}

export interface RenderVideoResult {
  outputPath: string;
  preset: RenderConfig["preset"];
  theme: RenderConfig["theme"];
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  fileSizeBytes: number;
  probe?: MediaProbeResult;
}

export interface RenderStillOptions {
  rawVideoPath: string;
  telemetry: RollTapeTelemetry;
  outputPath: string;
  config?: Partial<RenderConfig>;
  timestampMs?: number;
  frame?: number;
}

export interface RenderStillResult {
  outputPath: string;
  width: number;
  height: number;
  frame: number;
  tMs: number;
  sceneKind: SceneKind;
  sceneLayout: SceneLayout;
  cameraScale: number;
  camera3d: Camera3DFrameState;
  spotlightActive: boolean;
  cursor: {
    x: number;
    y: number;
    visible: boolean;
  };
}

export class StudioRenderError extends Error {
  public readonly causeError?: unknown;

  constructor(message: string, causeError?: unknown) {
    super(message);
    this.name = "StudioRenderError";
    this.causeError = causeError;
  }
}
