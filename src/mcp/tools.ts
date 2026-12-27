import { execFile } from "node:child_process";
import { mkdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  runPlanCommand,
  runRecordCommand,
  runRenderCommand,
} from "../cli/orchestrator.js";
import { discoverApp } from "../discover/index.js";
import { probeMedia, recordFlow } from "../record/index.js";
import {
  AudioModeSchema,
  BgmConfigSchema,
  BgmModeSchema,
  BrandWatermarkConfigSchema,
  Camera3DConfigSchema,
  DEFAULT_CAMERA_3D_CONFIG,
  DEFAULT_SPOTLIGHT_CONFIG,
  RenderPacingSchema,
  RenderPresetSchema,
  RenderStyleSchema,
  SpotlightConfigSchema,
  StudioThemeSchema,
  TtsProviderNameSchema,
  WindowFrameStyleSchema,
  parsePlan,
  parseTelemetry,
} from "../schema/index.js";
import type { RenderConfig } from "../schema/index.js";
import { renderStudioStill } from "../studio/index.js";

const execFileAsync = promisify(execFile);

export const MCP_TOOL_NAMES = [
  "discover_app",
  "plan_demo",
  "record_flow",
  "render_video",
  "inspect_frame",
] as const;

export type McpToolName = (typeof MCP_TOOL_NAMES)[number];

function jsonToolResult(payload: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: JSON.stringify(payload, null, 2),
      },
    ],
  };
}

function errorToolResult(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  return {
    isError: true,
    content: [
      {
        type: "text" as const,
        text: JSON.stringify({ ok: false, error: message }, null, 2),
      },
    ],
  };
}

function resolveLaunchAwareRenderConfig(args: {
  preset?: RenderConfig["preset"];
  style?: RenderConfig["style"];
  pacing?: RenderConfig["pacing"];
  theme?: RenderConfig["theme"];
  windowFrame?: RenderConfig["windowFrame"];
  audio?: RenderConfig["audio"];
  ttsProvider?: RenderConfig["ttsProvider"];
  voice?: string;
  voiceSpeed?: number;
  captions?: boolean;
  keystrokes?: boolean;
  windowUrl?: string;
  camera3d?: boolean | Partial<RenderConfig["camera3d"]>;
  spotlight?: boolean | Partial<RenderConfig["spotlight"]>;
  brand?: Partial<RenderConfig["brand"]>;
  bgm?: Partial<RenderConfig["bgm"]>;
}): Partial<RenderConfig> {
  const isLaunch = args.style === "launch";
  const resolvedCamera3d =
    typeof args.camera3d === "boolean"
      ? { ...DEFAULT_CAMERA_3D_CONFIG, enabled: args.camera3d }
      : args.camera3d !== undefined
        ? { ...DEFAULT_CAMERA_3D_CONFIG, ...args.camera3d }
        : isLaunch
          ? { ...DEFAULT_CAMERA_3D_CONFIG, enabled: true }
          : undefined;

  const resolvedSpotlight =
    typeof args.spotlight === "boolean"
      ? { ...DEFAULT_SPOTLIGHT_CONFIG, enabled: args.spotlight }
      : args.spotlight !== undefined
        ? { ...DEFAULT_SPOTLIGHT_CONFIG, ...args.spotlight }
        : isLaunch
          ? { ...DEFAULT_SPOTLIGHT_CONFIG, enabled: true }
          : undefined;

  return {
    preset: args.preset,
    style: args.style,
    pacing: args.pacing ?? (isLaunch ? "launch" : undefined),
    theme: args.theme ?? (isLaunch ? "apple-clean" : undefined),
    windowFrame:
      args.windowFrame ??
      (isLaunch ? (args.preset === "9:16" ? "iphone-dark" : "macos-light") : undefined),
    audio: args.audio ?? (args.voice ? "tts" : undefined),
    ttsProvider: args.ttsProvider ?? (args.voice ? "kokoro" : undefined),
    voice: args.voice,
    voiceSpeed: args.voiceSpeed,
    captions: args.captions,
    keystrokes: args.keystrokes,
    windowUrl: args.windowUrl,
    camera3d: resolvedCamera3d,
    spotlight: resolvedSpotlight,
    brand: args.brand ? BrandWatermarkConfigSchema.parse(args.brand) : undefined,
    bgm: args.bgm ? BgmConfigSchema.parse(args.bgm) : undefined,
  };
}

export async function extractVideoFramePng(params: {
  videoPath: string;
  timestampMs: number;
  outputPngPath: string;
}): Promise<void> {
  const sec = Math.max(0, params.timestampMs / 1000).toFixed(3);
  await mkdir(path.dirname(params.outputPngPath), { recursive: true });
  await execFileAsync(
    "ffmpeg",
    [
      "-y",
      "-ss",
      sec,
      "-i",
      params.videoPath,
      "-frames:v",
      "1",
      params.outputPngPath,
    ],
    { timeout: 20_000 },
  );
}

export function registerRollTapeTools(server: McpServer): void {
  // 1. discover_app
  server.tool(
    "discover_app",
    "Inspect a live localhost web app via headless Chromium and return visible interactive elements with resilient selectors and salience scores.",
    {
      url: z.string().url().describe("Target web app URL (e.g. http://localhost:3000)"),
      projectDir: z
        .string()
        .optional()
        .describe("Optional local project root for package.json/README.md context"),
      maxElements: z.number().int().min(1).max(64).optional().describe("Max elements to return"),
    },
    async (args) => {
      try {
        const discovery = await discoverApp({
          url: args.url,
          projectDir: args.projectDir,
          maxElements: args.maxElements,
        });
        return jsonToolResult({
          ok: true,
          url: discovery.url,
          title: discovery.title,
          description: discovery.description,
          headings: discovery.headings,
          pageHeight: discovery.pageHeight,
          viewport: {
            width: discovery.viewportWidth,
            height: discovery.viewportHeight,
          },
          elements: discovery.elements,
        });
      } catch (err) {
        return errorToolResult(err);
      }
    },
  );

  // 2. plan_demo
  server.tool(
    "plan_demo",
    "Generate a validated, editable rolltape.plan.json storyboard for a localhost web app. Supports studio (default) and launch (auto hook title, split layouts, macro spotlight, outro CTA) styles.",
    {
      url: z.string().url().describe("Target web app URL"),
      outPath: z.string().optional().describe("Where to save rolltape.plan.json"),
      projectDir: z.string().optional().describe("Optional project directory for README context"),
      goal: z.string().optional().describe("Optional narrative goal for the demo"),
      maxScenes: z.number().int().min(1).max(6).optional().describe("Max scenes (1-6)"),
      style: RenderStyleSchema.optional().describe("studio | launch (adds hook title + outro CTA)"),
      pacing: RenderPacingSchema.optional().describe("demo | launch"),
      viewport: z
        .object({
          width: z.number().int().min(320).max(3840),
          height: z.number().int().min(320).max(2160),
        })
        .optional()
        .describe("Optional custom viewport (e.g. { width: 390, height: 844 } for 9:16 mobile)"),
      useAi: z.boolean().optional().describe("Opt-in LLM caption/order refinement if API key set"),
    },
    async (args) => {
      try {
        const res = await runPlanCommand({
          url: args.url,
          outPath: args.outPath,
          projectDir: args.projectDir,
          goal: args.goal,
          maxScenes: args.maxScenes,
          style: args.style,
          pacing: args.pacing ?? (args.style === "launch" ? "launch" : undefined),
          viewport: args.viewport,
          useAi: args.useAi,
        });
        return jsonToolResult({
          ok: true,
          planPath: res.planPath,
          discoveredElements: res.discoveredElements,
          aiRefined: res.aiRefined,
          style: args.style ?? "studio",
          pacing: args.pacing ?? (args.style === "launch" ? "launch" : "demo"),
          plan: res.plan,
        });
      } catch (err) {
        return errorToolResult(err);
      }
    },
  );

  // 3. record_flow
  server.tool(
    "record_flow",
    "Execute a rolltape.plan.json (by path or inline JSON) in 2x Retina headless Chromium with OS cursor hidden, outputting 60fps CFR raw.mp4 and telemetry.json.",
    {
      planPath: z.string().optional().describe("Path to rolltape.plan.json"),
      plan: z.record(z.unknown()).optional().describe("Inline RollTapePlan v1.0 JSON object"),
      workDir: z.string().optional().describe("Session output directory"),
      fps: z.number().int().min(15).max(120).optional().describe("Target CFR FPS (default 60)"),
    },
    async (args) => {
      try {
        if (!args.planPath && !args.plan) {
          throw new Error("Provide either `planPath` or inline `plan` JSON.");
        }
        const result = args.plan
          ? await recordFlow({
              plan: parsePlan(args.plan),
              workDir: path.resolve(
                args.workDir ?? path.join(".rolltape", `session-${Date.now()}`),
              ),
              fps: args.fps,
            })
          : await runRecordCommand({
              planPath: args.planPath!,
              workDir: args.workDir,
              fps: args.fps,
            });

        return jsonToolResult({
          ok: true,
          sessionDir: result.sessionDir,
          planPath: result.planPath,
          rawVideoPath: result.rawVideoPath,
          telemetryPath: result.telemetryPath,
          durationMs: result.telemetry.capture.durationMs,
          scenes: result.telemetry.scenes,
          eventsCount: result.telemetry.events.length,
          probe: result.probe,
        });
      } catch (err) {
        return errorToolResult(err);
      }
    },
  );

  // 4. render_video
  server.tool(
    "render_video",
    "Composite a recorded session into a 60fps Screen Studio or Launch Mode MP4 (16:9, 1:1, 9:16) or 2-pass palette README GIF with 3D perspective camera, focus spotlight, kinetic titles, iPhone/macOS frames, procedural SFX, and BGM ducking.",
    {
      sessionDir: z.string().describe("Session directory containing raw.mp4 and telemetry.json"),
      outPath: z.string().optional().describe("Destination MP4 or GIF file path"),
      preset: RenderPresetSchema.optional().describe("16:9 | 1:1 | 9:16 | gif"),
      style: RenderStyleSchema.optional().describe("studio | launch"),
      pacing: RenderPacingSchema.optional().describe("demo | launch"),
      theme: StudioThemeSchema.optional().describe(
        "studio-dark | aurora | sunset | slate | minimal-light | apple-clean | pastel-aurora | violet-glow",
      ),
      windowFrame: WindowFrameStyleSchema.optional().describe(
        "macos-dark | macos-light | minimal | none | iphone-dark | iphone-light",
      ),
      audio: AudioModeSchema.optional().describe("sfx | off | tts"),
      ttsProvider: TtsProviderNameSchema.optional().describe("silent | kokoro | edge-tts"),
      voice: z
        .string()
        .trim()
        .min(1)
        .optional()
        .describe("Local Kokoro/Edge TTS voice ID (e.g. af_heart, am_michael); auto-enables Kokoro TTS"),
      voiceSpeed: z
        .number()
        .finite()
        .min(0.6)
        .max(1.6)
        .optional()
        .describe("Voiceover speaking speed multiplier (0.6..1.6, default 1.05)"),
      captions: z.boolean().optional().describe("Show animated scene captions"),
      keystrokes: z.boolean().optional().describe("Show keystroke pill HUD"),
      windowUrl: z.string().optional().describe("Custom URL string in macOS titlebar pill"),
      camera3d: z
        .union([z.boolean(), Camera3DConfigSchema.partial()])
        .optional()
        .describe("Enable/configure 3D perspective camera rig & specular glass sheen"),
      spotlight: z
        .union([z.boolean(), SpotlightConfigSchema.partial()])
        .optional()
        .describe("Enable/configure focus spotlight vignette & glowing accent rim"),
      brand: BrandWatermarkConfigSchema.partial()
        .optional()
        .describe("Optional corner brand watermark ({ name, badge, position })"),
      bgm: z
        .object({
          mode: BgmModeSchema.optional(),
          path: z.string().trim().min(1).optional(),
          volume: z.number().finite().min(0).max(1).optional(),
          duckDb: z.number().finite().min(-24).max(0).optional(),
        })
        .optional()
        .describe("Optional BGM bed ({ mode: 'off'|'auto'|'file', path, volume, duckDb })"),
    },
    async (args) => {
      try {
        const config = resolveLaunchAwareRenderConfig(args);
        const res = await runRenderCommand({
          sessionDir: args.sessionDir,
          outPath: args.outPath,
          config,
        });

        return jsonToolResult({
          ok: true,
          outputPath: res.render.outputPath,
          preset: res.render.preset,
          style: config.style ?? "studio",
          pacing: config.pacing ?? "demo",
          theme: res.render.theme,
          width: res.render.width,
          height: res.render.height,
          fps: res.render.fps,
          durationMs: res.render.durationMs,
          fileSizeBytes: res.render.fileSizeBytes,
          audio: res.audio,
        });
      } catch (err) {
        return errorToolResult(err);
      }
    },
  );

  // 5. inspect_frame
  server.tool(
    "inspect_frame",
    "Render or extract a PNG frame from a session or rendered video so the agent can visually inspect cursor alignment, spring zoom, 3D tilt, focus spotlight, kinetic titles, and device chrome.",
    {
      sessionDir: z
        .string()
        .optional()
        .describe("Recorded session directory to render a live composited Studio still"),
      videoPath: z
        .string()
        .optional()
        .describe("Rendered MP4/GIF path to extract an exact frame from via FFmpeg"),
      timestampMs: z.number().min(0).optional().describe("Target timestamp in milliseconds"),
      sceneIndex: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Scene index (0-based) to inspect midpoint of when using sessionDir"),
      preset: RenderPresetSchema.optional().describe("Preset when rendering still from sessionDir"),
      style: RenderStyleSchema.optional().describe("studio | launch when rendering still"),
      theme: StudioThemeSchema.optional().describe("Theme when rendering still from sessionDir"),
      windowFrame: WindowFrameStyleSchema.optional().describe("Window/device chrome style"),
      camera3d: z
        .union([z.boolean(), Camera3DConfigSchema.partial()])
        .optional()
        .describe("Enable/configure 3D perspective camera rig"),
      spotlight: z
        .union([z.boolean(), SpotlightConfigSchema.partial()])
        .optional()
        .describe("Enable/configure focus spotlight overlay"),
      brand: BrandWatermarkConfigSchema.partial()
        .optional()
        .describe("Optional corner brand watermark"),
      outPath: z.string().optional().describe("Optional path to persist the inspected PNG"),
    },
    async (args) => {
      let tempPng: string | undefined;
      try {
        if (!args.sessionDir && !args.videoPath) {
          throw new Error("Provide either `sessionDir` or `videoPath` to inspect a frame.");
        }

        const targetPng = args.outPath
          ? path.resolve(args.outPath)
          : path.join(
              os.tmpdir(),
              `rolltape-inspect-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.png`,
            );
        if (!args.outPath) {
          tempPng = targetPng;
        }

        if (args.sessionDir) {
          const sessionDir = path.resolve(args.sessionDir);
          const telemetry = parseTelemetry(
            JSON.parse(await readFile(path.join(sessionDir, "telemetry.json"), "utf8")),
          );
          const rawVideoPath = path.join(sessionDir, telemetry.capture.rawVideoFile);

          let targetMs = args.timestampMs;
          if (targetMs === undefined && args.sceneIndex !== undefined && telemetry.scenes.length > 0) {
            const clampedIdx = Math.max(0, Math.min(args.sceneIndex, telemetry.scenes.length - 1));
            const scene = telemetry.scenes[clampedIdx]!;
            targetMs = Math.round((scene.startMs + scene.endMs) / 2);
          }

          const config = resolveLaunchAwareRenderConfig({
            preset: args.preset ?? "16:9",
            style: args.style,
            theme: args.theme,
            windowFrame: args.windowFrame,
            camera3d: args.camera3d,
            spotlight: args.spotlight,
            brand: args.brand,
          });

          const still = await renderStudioStill({
            rawVideoPath,
            telemetry,
            outputPath: targetPng,
            timestampMs: targetMs ?? 0,
            config,
          });

          const pngBase64 = (await readFile(targetPng)).toString("base64");
          return {
            content: [
              {
                type: "image" as const,
                data: pngBase64,
                mimeType: "image/png",
              },
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    ok: true,
                    source: "studio-still",
                    ...still,
                    persistedPath: args.outPath ? targetPng : undefined,
                  },
                  null,
                  2,
                ),
              },
            ],
          };
        }

        // Direct rendered video extraction mode
        const resolvedVideo = path.resolve(args.videoPath!);
        const probe = await probeMedia(resolvedVideo);
        const clampedMs = Math.max(
          0,
          Math.min(args.timestampMs ?? Math.round(probe.durationMs / 2), Math.max(0, probe.durationMs - 50)),
        );

        await extractVideoFramePng({
          videoPath: resolvedVideo,
          timestampMs: clampedMs,
          outputPngPath: targetPng,
        });

        const pngBase64 = (await readFile(targetPng)).toString("base64");
        return {
          content: [
            {
              type: "image" as const,
              data: pngBase64,
              mimeType: "image/png",
            },
            {
              type: "text" as const,
              text: JSON.stringify(
                {
                  ok: true,
                  source: "video-extract",
                  videoPath: resolvedVideo,
                  timestampMs: clampedMs,
                  width: probe.width,
                  height: probe.height,
                  persistedPath: args.outPath ? targetPng : undefined,
                },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err) {
        return errorToolResult(err);
      } finally {
        if (tempPng) {
          await rm(tempPng, { force: true }).catch(() => {});
        }
      }
    },
  );
}
