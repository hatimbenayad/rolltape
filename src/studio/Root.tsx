import type React from "react";
import { Composition } from "remotion";
import { computeMotionTimeline } from "../motion/index.js";
import { DEFAULT_RENDER_CONFIG, SCHEMA_VERSION, parseTelemetry } from "../schema/index.js";
import { RollTapeComposition } from "./RollTapeComposition.js";
import { RENDER_PRESETS } from "./presets.js";
import type { RollTapeCompositionProps } from "./types.js";

const fallbackTelemetry = parseTelemetry({
  version: SCHEMA_VERSION,
  capture: {
    url: "http://localhost:3000",
    viewportWidth: 1440,
    viewportHeight: 900,
    deviceScaleFactor: 2,
    fps: 60,
    durationMs: 1000,
    rawVideoFile: "raw.mp4",
    recordingStartEpochMs: 0,
  },
  scenes: [],
  events: [],
});

const defaultProps: RollTapeCompositionProps = {
  videoUrl: "",
  telemetry: fallbackTelemetry,
  config: DEFAULT_RENDER_CONFIG,
  timeline: computeMotionTimeline(fallbackTelemetry, DEFAULT_RENDER_CONFIG),
  windowUrlDisplay: "localhost:3000",
};

export const ROLLTAPE_COMPOSITION_ID = "RollTapeDemo";

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id={ROLLTAPE_COMPOSITION_ID}
      component={RollTapeComposition as unknown as React.FC<Record<string, unknown>>}
      width={1920}
      height={1080}
      fps={60}
      durationInFrames={60}
      defaultProps={defaultProps as unknown as Record<string, unknown>}
      calculateMetadata={({ props }) => {
        const typed = props as unknown as RollTapeCompositionProps;
        const spec = RENDER_PRESETS[typed.config.preset];
        return {
          width: spec.width,
          height: spec.height,
          fps: typed.timeline.fps,
          durationInFrames: Math.max(1, typed.timeline.totalFrames),
        };
      }}
    />
  );
};
