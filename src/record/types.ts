import type { RollTapePlan, RollTapeTelemetry } from "../schema/index.js";

export interface RecordOptions {
  plan: RollTapePlan;
  workDir: string;
  fps?: number;
  maxVideoWidth?: number;
  stepTimeoutMs?: number;
  keepRawWebm?: boolean;
}

export interface MediaProbeResult {
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  codec: string;
  hasAudio: boolean;
}

export interface RecordResult {
  sessionDir: string;
  planPath: string;
  rawVideoPath: string;
  telemetryPath: string;
  telemetry: RollTapeTelemetry;
  probe: MediaProbeResult;
}

export class RecordingError extends Error {
  public readonly code: "FFMPEG_MISSING" | "NAVIGATION_FAILED" | "STEP_FAILED" | "NORMALIZE_FAILED";
  public readonly causeError?: unknown;

  constructor(
    code: "FFMPEG_MISSING" | "NAVIGATION_FAILED" | "STEP_FAILED" | "NORMALIZE_FAILED",
    message: string,
    causeError?: unknown,
  ) {
    super(message);
    this.name = "RecordingError";
    this.code = code;
    this.causeError = causeError;
  }
}
