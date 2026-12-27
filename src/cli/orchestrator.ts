import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildStudioAudioTrack } from "../audio/index.js";
import type { AudioMixResult } from "../audio/index.js";
import { generatePlan } from "../discover/index.js";
import { recordFlow } from "../record/index.js";
import type { RecordResult } from "../record/index.js";
import {
  parsePlan,
  parseRenderConfig,
  parseTelemetry,
  serializeStableJson,
} from "../schema/index.js";
import type {
  RenderConfig,
  RenderPacing,
  RenderStyle,
  RollTapePlan,
} from "../schema/index.js";
import { renderStudioStill, renderStudioVideo } from "../studio/index.js";
import type { RenderStillResult, RenderVideoResult } from "../studio/index.js";
import { CliArgError } from "./exit-codes.js";

export interface PlanCommandOptions {
  url: string;
  outPath?: string;
  projectDir?: string;
  useAi?: boolean;
  goal?: string;
  maxScenes?: number;
  style?: RenderStyle;
  pacing?: RenderPacing;
  viewport?: { width: number; height: number };
}

export interface PlanCommandResult {
  planPath: string;
  plan: RollTapePlan;
  discoveredElements: number;
  aiRefined: boolean;
}

export async function runPlanCommand(
  options: PlanCommandOptions,
): Promise<PlanCommandResult> {
  const outPath = path.resolve(options.outPath ?? "rolltape.plan.json");
  const generated = await generatePlan({
    url: options.url,
    projectDir: options.projectDir,
    useAi: options.useAi,
    goal: options.goal,
    maxScenes: options.maxScenes,
    style: options.style,
    pacing: options.pacing,
    viewport: options.viewport,
  });

  await mkdir(path.dirname(outPath), { recursive: true });
  await writeFile(outPath, serializeStableJson(generated.plan), "utf8");

  return {
    planPath: outPath,
    plan: generated.plan,
    discoveredElements: generated.discovery.elements.length,
    aiRefined: generated.aiRefined,
  };
}

export interface RecordCommandOptions {
  planPath: string;
  workDir?: string;
  fps?: number;
}

export async function runRecordCommand(
  options: RecordCommandOptions,
): Promise<RecordResult> {
  const planPath = path.resolve(options.planPath);
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(await readFile(planPath, "utf8"));
  } catch (err) {
    throw new CliArgError(
      `Could not read plan file "${planPath}": ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const plan = parsePlan(rawJson);
  const workDir = path.resolve(
    options.workDir ?? path.join(".rolltape", `session-${Date.now()}`),
  );

  return recordFlow({
    plan,
    workDir,
    fps: options.fps,
  });
}

export interface RenderCommandOptions {
  sessionDir: string;
  outPath?: string;
  config?: Partial<RenderConfig>;
  onProgress?: (progress: number) => void;
}

export interface RenderCommandResult {
  render: RenderVideoResult;
  audio: AudioMixResult;
}

export async function runRenderCommand(
  options: RenderCommandOptions,
): Promise<RenderCommandResult> {
  const sessionDir = path.resolve(options.sessionDir);
  const telemetryPath = path.join(sessionDir, "telemetry.json");
  let rawTelemetry: unknown;
  try {
    rawTelemetry = JSON.parse(await readFile(telemetryPath, "utf8"));
  } catch (err) {
    throw new CliArgError(
      `Could not read telemetry.json in "${sessionDir}": ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const telemetry = parseTelemetry(rawTelemetry);
  const config = parseRenderConfig(options.config);
  const rawVideoPath = path.join(sessionDir, telemetry.capture.rawVideoFile);
  const defaultOutName = config.preset === "gif" ? "rolltape-demo.gif" : "rolltape-demo.mp4";
  const outputPath = path.resolve(options.outPath ?? defaultOutName);

  const audio = await buildStudioAudioTrack({
    telemetry,
    config,
    outputPath: path.join(sessionDir, "mix.wav"),
  });

  const render = await renderStudioVideo({
    rawVideoPath,
    telemetry: audio.adjustedTelemetry ?? telemetry,
    audioPath: audio.audioPath,
    outputPath,
    config,
    onProgress: options.onProgress,
  });

  return { render, audio };
}

export interface InspectCommandOptions {
  sessionDir: string;
  outPath?: string;
  timestampMs?: number;
  sceneIndex?: number;
  config?: Partial<RenderConfig>;
}

export async function runInspectCommand(
  options: InspectCommandOptions,
): Promise<RenderStillResult> {
  const sessionDir = path.resolve(options.sessionDir);
  const telemetryPath = path.join(sessionDir, "telemetry.json");
  let rawTelemetry: unknown;
  try {
    rawTelemetry = JSON.parse(await readFile(telemetryPath, "utf8"));
  } catch (err) {
    throw new CliArgError(
      `Could not read telemetry.json in "${sessionDir}": ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  const telemetry = parseTelemetry(rawTelemetry);
  const config = parseRenderConfig(options.config);
  const rawVideoPath = path.join(sessionDir, telemetry.capture.rawVideoFile);
  const outputPath = path.resolve(options.outPath ?? path.join(sessionDir, "inspect-frame.png"));

  let targetMs = options.timestampMs;
  if (targetMs === undefined && options.sceneIndex !== undefined && telemetry.scenes.length > 0) {
    const clampedIdx = Math.max(0, Math.min(options.sceneIndex, telemetry.scenes.length - 1));
    const scene = telemetry.scenes[clampedIdx]!;
    targetMs = Math.round((scene.startMs + scene.endMs) / 2);
  }

  return renderStudioStill({
    rawVideoPath,
    telemetry,
    outputPath,
    timestampMs: targetMs ?? 0,
    config,
  });
}

export interface FullPipelineOptions {
  url?: string;
  planPath?: string;
  outPath?: string;
  workDir?: string;
  projectDir?: string;
  useAi?: boolean;
  goal?: string;
  viewport?: { width: number; height: number };
  config?: Partial<RenderConfig>;
  onStage?: (stage: "plan" | "record" | "audio" | "render", detail: string) => void;
  onRenderProgress?: (progress: number) => void;
}

export interface FullPipelineResult {
  sessionDir: string;
  planPath: string;
  rawVideoPath: string;
  telemetryPath: string;
  outputPath: string;
  preset: RenderConfig["preset"];
  style: RenderConfig["style"];
  pacing: RenderConfig["pacing"];
  theme: RenderConfig["theme"];
  width: number;
  height: number;
  fps: number;
  durationMs: number;
  fileSizeBytes: number;
  audioMode: RenderConfig["audio"];
  bgmMode: RenderConfig["bgm"]["mode"];
  scenesCount: number;
  eventsCount: number;
}

export async function runFullPipeline(
  options: FullPipelineOptions,
): Promise<FullPipelineResult> {
  const config = parseRenderConfig(options.config);
  const workDir = path.resolve(
    options.workDir ?? path.join(".rolltape", `session-${Date.now()}`),
  );
  await mkdir(workDir, { recursive: true });

  let plan: RollTapePlan;
  let planPath: string;

  if (options.planPath) {
    options.onStage?.("plan", `Loading storyboard ${options.planPath}`);
    const resolvedPlan = path.resolve(options.planPath);
    try {
      plan = parsePlan(JSON.parse(await readFile(resolvedPlan, "utf8")));
    } catch (err) {
      if (err instanceof Error && err.name === "RollTapeValidationError") {
        throw err;
      }
      throw new CliArgError(
        `Could not read plan "${resolvedPlan}": ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    planPath = resolvedPlan;
  } else {
    if (!options.url) {
      throw new CliArgError(
        "Provide a target URL (e.g. `rolltape http://localhost:3000`) or `--plan <path>`.",
      );
    }
    options.onStage?.("plan", `Discovering ${options.url}`);
    const defaultMobileViewport =
      config.style === "launch" && config.preset === "9:16"
        ? { width: 390, height: 844 }
        : undefined;
    const planned = await runPlanCommand({
      url: options.url,
      outPath: path.join(workDir, "rolltape.plan.json"),
      projectDir: options.projectDir ?? process.cwd(),
      useAi: options.useAi,
      goal: options.goal,
      style: config.style,
      pacing: config.pacing,
      viewport: options.viewport ?? defaultMobileViewport,
    });
    plan = planned.plan;
    planPath = planned.planPath;
  }

  options.onStage?.("record", `Recording ${plan.scenes.length} scenes at 2x Retina`);
  const recorded = await recordFlow({
    plan,
    workDir,
    fps: config.preset === "gif" ? 60 : config.fps,
  });

  options.onStage?.("audio", `Synthesizing studio audio (${config.audio})`);
  const audio = await buildStudioAudioTrack({
    telemetry: recorded.telemetry,
    config,
    outputPath: path.join(workDir, "mix.wav"),
  });

  const defaultOutName = config.preset === "gif" ? "rolltape-demo.gif" : "rolltape-demo.mp4";
  const outputPath = path.resolve(options.outPath ?? defaultOutName);

  options.onStage?.("render", `Compositing ${config.preset} (${config.theme})`);
  const rendered = await renderStudioVideo({
    rawVideoPath: recorded.rawVideoPath,
    telemetry: audio.adjustedTelemetry ?? recorded.telemetry,
    audioPath: audio.audioPath,
    outputPath,
    config,
    onProgress: options.onRenderProgress,
  });

  return {
    sessionDir: recorded.sessionDir,
    planPath,
    rawVideoPath: recorded.rawVideoPath,
    telemetryPath: recorded.telemetryPath,
    outputPath: rendered.outputPath,
    preset: rendered.preset,
    style: config.style,
    pacing: config.pacing,
    theme: rendered.theme,
    width: rendered.width,
    height: rendered.height,
    fps: rendered.fps,
    durationMs: rendered.durationMs,
    fileSizeBytes: rendered.fileSizeBytes,
    audioMode: audio.mode,
    bgmMode: audio.bgmMode,
    scenesCount: recorded.telemetry.scenes.length,
    eventsCount: recorded.telemetry.events.length,
  };
}
