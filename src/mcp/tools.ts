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
  RenderPresetSchema,
  StudioThemeSchema,
  TtsProviderNameSchema,
  WindowFrameStyleSchema,
  parsePlan,
  parseTelemetry,
} from "../schema/index.js";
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
    "Generate a validated, editable rolltape.plan.json storyboard for a localhost web app (zero API keys required by default).",
    {
      url: z.string().url().describe("Target web app URL"),
      outPath: z.string().optional().describe("Where to save rolltape.plan.json"),
      projectDir: z.string().optional().describe("Optional project directory for README context"),
      goal: z.string().optional().describe("Optional narrative goal for the demo"),
      maxScenes: z.number().int().min(1).max(6).optional().describe("Max scenes (1-6)"),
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
          useAi: args.useAi,
        });
        return jsonToolResult({
          ok: true,
          planPath: res.planPath,
          discoveredElements: res.discoveredElements,
          aiRefined: res.aiRefined,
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
    "Composite a recorded session into a 60fps Screen Studio MP4 (16:9, 1:1, 9:16) or 2-pass palette README GIF with smooth Bezier cursor, spring auto-zoom, macOS framing, captions, and procedural SFX.",
    {
      sessionDir: z.string().describe("Session directory containing raw.mp4 and telemetry.json"),
      outPath: z.string().optional().describe("Destination MP4 or GIF file path"),
      preset: RenderPresetSchema.optional().describe("16:9 | 1:1 | 9:16 | gif"),
      theme: StudioThemeSchema.optional().describe(
        "studio-dark | aurora | sunset | slate | minimal-light",
      ),
      windowFrame: WindowFrameStyleSchema.optional().describe(
        "macos-dark | macos-light | minimal | none",
      ),
      audio: AudioModeSchema.optional().describe("sfx | off | tts"),
      ttsProvider: TtsProviderNameSchema.optional().describe("silent | kokoro | edge-tts"),
      captions: z.boolean().optional().describe("Show animated scene captions"),
      keystrokes: z.boolean().optional().describe("Show keystroke pill HUD"),
      windowUrl: z.string().optional().describe("Custom URL string in macOS titlebar pill"),
    },
    async (args) => {
      try {
        const res = await runRenderCommand({
          sessionDir: args.sessionDir,
          outPath: args.outPath,
          config: {
            preset: args.preset,
            theme: args.theme,
            windowFrame: args.windowFrame,
            audio: args.audio,
            ttsProvider: args.ttsProvider,
            captions: args.captions,
            keystrokes: args.keystrokes,
            windowUrl: args.windowUrl,
          },
        });

        return jsonToolResult({
          ok: true,
          outputPath: res.render.outputPath,
          preset: res.render.preset,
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
    "Render or extract a PNG frame from a session or rendered video so the agent can visually inspect cursor alignment, spring zoom, macOS framing, and captions.",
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
      theme: StudioThemeSchema.optional().describe("Theme when rendering still from sessionDir"),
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

          const still = await renderStudioStill({
            rawVideoPath,
            telemetry,
            outputPath: targetPng,
            timestampMs: targetMs ?? 0,
            config: {
              preset: args.preset ?? "16:9",
              theme: args.theme ?? "studio-dark",
            },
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
