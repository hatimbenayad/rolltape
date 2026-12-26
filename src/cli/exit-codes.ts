import { DiscoveryError } from "../discover/index.js";
import { RecordingError } from "../record/index.js";
import { RollTapeValidationError } from "../schema/index.js";
import { StudioRenderError } from "../studio/index.js";

export const EXIT_CODES = {
  OK: 0,
  PIPELINE_ERROR: 1,
  INVALID_ARGS: 2,
  RUNTIME_ERROR: 3,
} as const;

export type ExitCode = (typeof EXIT_CODES)[keyof typeof EXIT_CODES];

export class CliArgError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CliArgError";
  }
}

export function classifyErrorExitCode(error: unknown): ExitCode {
  if (error instanceof CliArgError || error instanceof RollTapeValidationError) {
    return EXIT_CODES.INVALID_ARGS;
  }

  if (error instanceof DiscoveryError) {
    if (error.message.toLowerCase().includes("invalid target url")) {
      return EXIT_CODES.INVALID_ARGS;
    }
    return EXIT_CODES.RUNTIME_ERROR;
  }

  if (error instanceof RecordingError) {
    if (error.code === "STEP_FAILED") {
      return EXIT_CODES.PIPELINE_ERROR;
    }
    return EXIT_CODES.RUNTIME_ERROR;
  }

  if (error instanceof StudioRenderError) {
    return EXIT_CODES.RUNTIME_ERROR;
  }

  return EXIT_CODES.PIPELINE_ERROR;
}
