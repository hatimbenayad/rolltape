import * as clack from "@clack/prompts";
import { Command, CommanderError } from "commander";
import { ROLLTAPE_VERSION } from "../index.js";
import { startMcpServer } from "../mcp/index.js";
import {
  DEFAULT_BGM_CONFIG,
  DEFAULT_BRAND_CONFIG,
  DEFAULT_CAMERA_3D_CONFIG,
  DEFAULT_SPOTLIGHT_CONFIG,
  RenderPacingSchema,
  RenderStyleSchema,
  parseRenderConfig,
} from "../schema/index.js";
import type { RenderConfig, RenderPacing, RenderStyle } from "../schema/index.js";
import { runDoctor } from "./doctor.js";
import { CliArgError, EXIT_CODES, classifyErrorExitCode } from "./exit-codes.js";
import {
  runFullPipeline,
  runInspectCommand,
  runPlanCommand,
  runRecordCommand,
  runRenderCommand,
} from "./orchestrator.js";
import { resolveLaunchProfile } from "./profiles.js";

export interface SharedRenderFlags {
  profile?: string;
  preset?: string;
  style?: string;
  pacing?: string;
  theme?: string;
  windowFrame?: string;
  audio?: string;
  ttsProvider?: string;
  voice?: string;
  voiceSpeed?: string;
  captions?: boolean;
  keystrokes?: boolean;
  windowUrl?: string;
  camera3d?: boolean;
  spotlight?: boolean;
  brand?: string;
  brandBadge?: string;
  brandPosition?: string;
  bgm?: string;
  bgmVolume?: string;
  viewport?: string;
  json?: boolean;
}

export function parseViewportFlag(raw: string): { width: number; height: number } {
  const match = /^(\d+)x(\d+)$/i.exec(raw.trim());
  if (!match) {
    throw new CliArgError(`Invalid --viewport "${raw}". Expected WxH (e.g. 1440x900 or 390x844).`);
  }
  const width = Number(match[1]);
  const height = Number(match[2]);
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 320 ||
    width > 3840 ||
    height < 320 ||
    height > 2160
  ) {
    throw new CliArgError(
      `Invalid --viewport "${raw}". Width must be 320..3840 and height must be 320..2160.`,
    );
  }
  return { width, height };
}

export function parseBgmFlag(raw: string): { mode: "off" | "auto" | "file"; path?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new CliArgError('Invalid --bgm value. Use "off", "auto", or a path to an audio file.');
  }
  const lower = trimmed.toLowerCase();
  if (lower === "off") return { mode: "off" };
  if (lower === "auto") return { mode: "auto" };
  return { mode: "file", path: trimmed };
}

export function buildRenderConfigFromFlags(flags: SharedRenderFlags): RenderConfig {
  const profile = flags.profile !== undefined ? resolveLaunchProfile(flags.profile) : undefined;
  const effectiveFlags: SharedRenderFlags = profile
    ? {
        ...profile,
        ...Object.fromEntries(Object.entries(flags).filter(([, v]) => v !== undefined)),
      }
    : flags;

  let style: RenderStyle = "studio";
  if (effectiveFlags.style !== undefined) {
    const parsedStyle = RenderStyleSchema.safeParse(effectiveFlags.style);
    if (!parsedStyle.success) {
      throw new CliArgError(
        `Invalid --style "${effectiveFlags.style}". Expected "studio" or "launch".`,
      );
    }
    style = parsedStyle.data;
  }
  const isLaunch = style === "launch";

  const raw: Record<string, unknown> = { style };
  if (effectiveFlags.preset !== undefined) raw.preset = effectiveFlags.preset;

  if (effectiveFlags.pacing !== undefined) {
    raw.pacing = effectiveFlags.pacing;
  } else if (isLaunch) {
    raw.pacing = "launch";
  }

  if (effectiveFlags.theme !== undefined) {
    raw.theme = effectiveFlags.theme;
  } else if (isLaunch) {
    raw.theme = "apple-clean";
  }

  if (effectiveFlags.windowFrame !== undefined) {
    raw.windowFrame = effectiveFlags.windowFrame;
  } else if (isLaunch) {
    raw.windowFrame = effectiveFlags.preset === "9:16" ? "iphone-dark" : "macos-light";
  }

  if (flags.audio !== undefined) {
    raw.audio = flags.audio;
  } else if (effectiveFlags.voice !== undefined) {
    raw.audio = "tts";
  } else if (effectiveFlags.audio !== undefined) {
    raw.audio = effectiveFlags.audio;
  }
  if (flags.ttsProvider !== undefined) {
    raw.ttsProvider = flags.ttsProvider;
  } else if (effectiveFlags.voice !== undefined) {
    raw.ttsProvider = "kokoro";
  } else if (effectiveFlags.ttsProvider !== undefined) {
    raw.ttsProvider = effectiveFlags.ttsProvider;
  }
  if (effectiveFlags.voice !== undefined) raw.voice = effectiveFlags.voice;
  if (effectiveFlags.voiceSpeed !== undefined) {
    const speed = Number(effectiveFlags.voiceSpeed);
    if (!Number.isFinite(speed)) {
      throw new CliArgError(
        `Invalid --voice-speed "${effectiveFlags.voiceSpeed}". Expected a number 0.6..1.6.`,
      );
    }
    raw.voiceSpeed = speed;
  }
  if (effectiveFlags.captions !== undefined) raw.captions = effectiveFlags.captions;
  if (effectiveFlags.keystrokes !== undefined) raw.keystrokes = effectiveFlags.keystrokes;
  if (effectiveFlags.windowUrl !== undefined) raw.windowUrl = effectiveFlags.windowUrl;

  if (effectiveFlags.camera3d !== undefined || isLaunch) {
    raw.camera3d = {
      ...DEFAULT_CAMERA_3D_CONFIG,
      enabled: effectiveFlags.camera3d ?? isLaunch,
    };
  }

  if (effectiveFlags.spotlight !== undefined || isLaunch) {
    raw.spotlight = {
      ...DEFAULT_SPOTLIGHT_CONFIG,
      enabled: effectiveFlags.spotlight ?? isLaunch,
    };
  }

  if (
    effectiveFlags.brand !== undefined ||
    effectiveFlags.brandBadge !== undefined ||
    effectiveFlags.brandPosition !== undefined
  ) {
    raw.brand = {
      ...DEFAULT_BRAND_CONFIG,
      ...(effectiveFlags.brand !== undefined ? { name: effectiveFlags.brand } : {}),
      ...(effectiveFlags.brandBadge !== undefined ? { badge: effectiveFlags.brandBadge } : {}),
      ...(effectiveFlags.brandPosition !== undefined
        ? { position: effectiveFlags.brandPosition }
        : {}),
    };
  }

  if (effectiveFlags.bgm !== undefined || effectiveFlags.bgmVolume !== undefined) {
    const parsedBgm =
      effectiveFlags.bgm !== undefined
        ? parseBgmFlag(effectiveFlags.bgm)
        : { mode: "off" as const };
    let volume = DEFAULT_BGM_CONFIG.volume;
    if (effectiveFlags.bgmVolume !== undefined) {
      volume = Number(effectiveFlags.bgmVolume);
      if (!Number.isFinite(volume)) {
        throw new CliArgError(
          `Invalid --bgm-volume "${effectiveFlags.bgmVolume}". Expected a number 0..1.`,
        );
      }
    }
    raw.bgm = {
      ...DEFAULT_BGM_CONFIG,
      ...parsedBgm,
      volume,
    };
  }

  // Validate fail-fast before launching browsers
  return parseRenderConfig(raw);
}

function writeJson(payload: unknown): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function createProgram(hooks?: {
  onResult?: (code: number) => void;
  startMcp?: () => Promise<void>;
}): Command {
  const program = new Command();
  let exitCode: number = EXIT_CODES.OK;

  const setCode = (code: number) => {
    exitCode = code;
    hooks?.onResult?.(code);
  };

  const handleFailure = (err: unknown, jsonMode: boolean) => {
    const code = classifyErrorExitCode(err);
    const message = err instanceof Error ? err.message : String(err);
    setCode(code);
    if (jsonMode) {
      writeJson({ ok: false, exitCode: code, error: message });
    } else {
      clack.log.error(message);
    }
  };

  program
    .name("rolltape")
    .description(
      "Open-source Screen Studio for coding agents — turn any localhost app into a 60fps product demo video.",
    )
    .version(ROLLTAPE_VERSION, "-v, --version", "Display version number")
    .enablePositionalOptions()
    .exitOverride();

  // Default one-command flow: rolltape [url]
  program
    .argument("[url]", "Target localhost web app URL (e.g. http://localhost:3000)")
    .option("--plan <path>", "Use an existing rolltape.plan.json instead of auto-planning")
    .option(
      "--profile <name>",
      "Curated preset profile: product-hunt | x-launch | readme-gif | mobile-reel",
    )
    .option("--preset <preset>", "Output preset: 16:9 | 1:1 | 9:16 | gif")
    .option("--style <style>", "Production style: studio | launch")
    .option("--pacing <pacing>", "Motion & storyboard pacing: demo | launch")
    .option(
      "--theme <theme>",
      "Studio backdrop theme: studio-dark | aurora | sunset | slate | minimal-light | apple-clean | pastel-aurora | violet-glow",
    )
    .option(
      "--window-frame <style>",
      "Window chrome style: macos-dark | macos-light | minimal | none | iphone-dark | iphone-light",
    )
    .option("--audio <mode>", "Audio mode: sfx | off | tts")
    .option("--tts-provider <provider>", "Optional TTS provider: silent | kokoro | edge-tts")
    .option("--voice <id>", "Local Kokoro/Edge TTS voice ID (auto-enables --audio tts --tts-provider kokoro)")
    .option("--voice-speed <number>", "Voiceover speaking speed multiplier (0.6..1.6, default 1.05)")
    .option("--bgm <modeOrPath>", "Background music: off | auto | <path-to-audio>")
    .option("--bgm-volume <number>", "BGM volume gain (0..1)")
    .option("--brand <name>", "Optional corner brand watermark name")
    .option("--brand-badge <label>", "Optional pill badge next to brand watermark")
    .option(
      "--brand-position <pos>",
      "Brand watermark corner: top-left | top-right | bottom-left | bottom-right",
    )
    .option("--camera-3d", "Enable 3D perspective camera rig & specular glass sheen")
    .option("--no-camera-3d", "Disable 3D perspective camera rig")
    .option("--spotlight", "Enable focus spotlight vignette & accent rim")
    .option("--no-spotlight", "Disable focus spotlight vignette")
    .option("--viewport <WxH>", "Custom recording viewport size (e.g. 1440x900 or 390x844)")
    .option("--captions", "Enable animated lower-third captions", true)
    .option("--no-captions", "Disable lower-third captions")
    .option("--keystrokes", "Enable keystroke HUD pill", true)
    .option("--no-keystrokes", "Disable keystroke HUD pill")
    .option("--window-url <label>", "Custom display URL in macOS titlebar pill")
    .option("--ai", "Opt-in LLM storyboard refinement (uses env API key if set)", false)
    .option("--goal <text>", "Optional narrative goal for storyboard generation")
    .option("--out <path>", "Output video or GIF path")
    .option("--work-dir <dir>", "Working directory for session artifacts")
    .option("--json", "Emit machine-readable JSON to stdout (zero ANSI output)", false)
    .action(async (url: string | undefined, opts: SharedRenderFlags & {
      plan?: string;
      ai?: boolean;
      goal?: string;
      out?: string;
      workDir?: string;
    }) => {
      const jsonMode = Boolean(opts.json);
      try {
        if (!url && !opts.plan) {
          throw new CliArgError(
            "Missing target URL. Run `rolltape http://localhost:3000` or `rolltape --help`.",
          );
        }

        const config = buildRenderConfigFromFlags(opts);
        const viewport = opts.viewport !== undefined ? parseViewportFlag(opts.viewport) : undefined;
        const spinner = jsonMode ? undefined : clack.spinner();
        if (!jsonMode) {
          clack.intro(`rolltape v${ROLLTAPE_VERSION}`);
          spinner?.start(
            config.style === "launch"
              ? "Initializing Launch Video Engine..."
              : "Initializing Screen Studio pipeline...",
          );
        }

        const result = await runFullPipeline({
          url,
          planPath: opts.plan,
          outPath: opts.out,
          workDir: opts.workDir,
          useAi: opts.ai,
          goal: opts.goal,
          viewport,
          config,
          onStage: (_stage, detail) => {
            spinner?.message(detail);
          },
          onRenderProgress: (p) => {
            spinner?.message(`Rendering ${config.preset} (${Math.round(p * 100)}%)`);
          },
        });

        if (jsonMode) {
          writeJson({ ok: true, ...result });
        } else {
          spinner?.stop("Demo rendered cleanly!");
          clack.outro(
            `Saved ${result.outputPath} (${result.width}x${result.height} @ ${result.fps}fps, ${formatBytes(result.fileSizeBytes)})`,
          );
        }
        setCode(EXIT_CODES.OK);
      } catch (err) {
        handleFailure(err, jsonMode);
      }
    });

  // Subcommand: plan
  program
    .command("plan")
    .description("Inspect a live app and generate an editable rolltape.plan.json storyboard")
    .argument("<url>", "Target web app URL")
    .option("--out <path>", "Output plan file path", "rolltape.plan.json")
    .option("--project-dir <dir>", "Optional project directory for README/package.json context")
    .option("--style <style>", "Storyboard style: studio | launch")
    .option("--pacing <pacing>", "Storyboard pacing: demo | launch")
    .option("--viewport <WxH>", "Custom viewport size (e.g. 1440x900 or 390x844)")
    .option("--ai", "Opt-in LLM storyboard refinement", false)
    .option("--goal <text>", "Optional narrative goal")
    .option("--json", "Emit JSON to stdout", false)
    .action(async (url: string, opts: {
      out?: string;
      projectDir?: string;
      style?: string;
      pacing?: string;
      viewport?: string;
      ai?: boolean;
      goal?: string;
      json?: boolean;
    }, cmd: Command) => {
      const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
      try {
        let style: RenderStyle | undefined;
        if (opts.style !== undefined) {
          const parsedStyle = RenderStyleSchema.safeParse(opts.style);
          if (!parsedStyle.success) {
            throw new CliArgError(`Invalid --style "${opts.style}". Expected "studio" or "launch".`);
          }
          style = parsedStyle.data;
        }
        let pacing: RenderPacing | undefined = style === "launch" ? "launch" : undefined;
        if (opts.pacing !== undefined) {
          const parsedPacing = RenderPacingSchema.safeParse(opts.pacing);
          if (!parsedPacing.success) {
            throw new CliArgError(`Invalid --pacing "${opts.pacing}". Expected "demo" or "launch".`);
          }
          pacing = parsedPacing.data;
        }
        const viewport = opts.viewport !== undefined ? parseViewportFlag(opts.viewport) : undefined;

        const spinner = jsonMode ? undefined : clack.spinner();
        spinner?.start(`Discovering ${url}...`);
        const result = await runPlanCommand({
          url,
          outPath: opts.out,
          projectDir: opts.projectDir ?? process.cwd(),
          useAi: opts.ai,
          goal: opts.goal,
          style,
          pacing,
          viewport,
        });
        if (jsonMode) {
          writeJson({ ok: true, ...result });
        } else {
          spinner?.stop(
            `Planned ${result.plan.scenes.length} scenes from ${result.discoveredElements} interactive elements.`,
          );
          clack.outro(`Wrote storyboard: ${result.planPath}`);
        }
        setCode(EXIT_CODES.OK);
      } catch (err) {
        handleFailure(err, jsonMode);
      }
    });

  // Subcommand: record
  program
    .command("record")
    .description("Execute a rolltape.plan.json in 2x Retina Chromium and capture telemetry.json")
    .requiredOption("--plan <path>", "Path to rolltape.plan.json")
    .option("--out <dir>", "Output session directory")
    .option("--json", "Emit JSON to stdout", false)
    .action(async (opts: { plan: string; out?: string; json?: boolean }, cmd: Command) => {
      const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
      try {
        const spinner = jsonMode ? undefined : clack.spinner();
        spinner?.start(`Recording ${opts.plan}...`);
        const result = await runRecordCommand({
          planPath: opts.plan,
          workDir: opts.out,
        });
        if (jsonMode) {
          writeJson({
            ok: true,
            sessionDir: result.sessionDir,
            rawVideoPath: result.rawVideoPath,
            telemetryPath: result.telemetryPath,
            durationMs: result.telemetry.capture.durationMs,
            eventsCount: result.telemetry.events.length,
            probe: result.probe,
          });
        } else {
          spinner?.stop(
            `Recorded ${result.probe.width}x${result.probe.height} @ ${result.probe.fps}fps (${result.telemetry.events.length} events).`,
          );
          clack.outro(`Session saved to ${result.sessionDir}`);
        }
        setCode(EXIT_CODES.OK);
      } catch (err) {
        handleFailure(err, jsonMode);
      }
    });

  // Subcommand: render
  program
    .command("render")
    .description("Composite a recorded session into a Screen Studio MP4 or README GIF")
    .requiredOption("--session <dir>", "Recorded session directory containing raw.mp4 & telemetry.json")
    .option(
      "--profile <name>",
      "Curated preset profile: product-hunt | x-launch | readme-gif | mobile-reel",
    )
    .option("--preset <preset>", "Output preset: 16:9 | 1:1 | 9:16 | gif")
    .option("--style <style>", "Production style: studio | launch")
    .option("--pacing <pacing>", "Motion pacing: demo | launch")
    .option("--theme <theme>", "Studio backdrop theme")
    .option("--window-frame <style>", "Window chrome style")
    .option("--audio <mode>", "Audio mode: sfx | off | tts")
    .option("--tts-provider <provider>", "Optional TTS provider: silent | kokoro | edge-tts")
    .option("--voice <id>", "Local Kokoro/Edge TTS voice ID (auto-enables --audio tts --tts-provider kokoro)")
    .option("--voice-speed <number>", "Voiceover speaking speed multiplier (0.6..1.6, default 1.05)")
    .option("--bgm <modeOrPath>", "Background music: off | auto | <path-to-audio>")
    .option("--bgm-volume <number>", "BGM volume gain (0..1)")
    .option("--brand <name>", "Optional corner brand watermark name")
    .option("--brand-badge <label>", "Optional pill badge next to brand watermark")
    .option("--brand-position <pos>", "Brand watermark corner")
    .option("--camera-3d", "Enable 3D perspective camera rig & specular glass sheen")
    .option("--no-camera-3d", "Disable 3D perspective camera rig")
    .option("--spotlight", "Enable focus spotlight vignette & accent rim")
    .option("--no-spotlight", "Disable focus spotlight vignette")
    .option("--captions", "Enable animated captions", true)
    .option("--no-captions", "Disable captions")
    .option("--keystrokes", "Enable keystroke HUD pill", true)
    .option("--no-keystrokes", "Disable keystroke HUD")
    .option("--window-url <label>", "Custom display URL in macOS titlebar pill")
    .option("--out <path>", "Output video or GIF file path")
    .option("--json", "Emit JSON to stdout", false)
    .action(async (opts: SharedRenderFlags & { session: string; out?: string }, cmd: Command) => {
      const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
      try {
        const config = buildRenderConfigFromFlags(opts);
        const spinner = jsonMode ? undefined : clack.spinner();
        spinner?.start(`Rendering ${config.preset} (${config.theme})...`);
        const result = await runRenderCommand({
          sessionDir: opts.session,
          outPath: opts.out,
          config,
          onProgress: (p) => {
            spinner?.message(`Rendering ${config.preset} (${Math.round(p * 100)}%)`);
          },
        });
        if (jsonMode) {
          writeJson({ ok: true, ...result.render, audio: result.audio });
        } else {
          spinner?.stop("Studio render complete!");
          clack.outro(
            `Saved ${result.render.outputPath} (${formatBytes(result.render.fileSizeBytes)})`,
          );
        }
        setCode(EXIT_CODES.OK);
      } catch (err) {
        handleFailure(err, jsonMode);
      }
    });

  // Subcommand: inspect
  program
    .command("inspect")
    .description("Render a single composited PNG frame from a session for visual self-QA")
    .requiredOption("--session <dir>", "Recorded session directory containing raw.mp4 & telemetry.json")
    .option("--timestamp <ms>", "Target timestamp in milliseconds")
    .option("--scene <index>", "0-based scene index to inspect midpoint of")
    .option(
      "--profile <name>",
      "Curated preset profile: product-hunt | x-launch | readme-gif | mobile-reel",
    )
    .option("--preset <preset>", "Output preset: 16:9 | 1:1 | 9:16 | gif")
    .option("--style <style>", "Production style: studio | launch")
    .option("--pacing <pacing>", "Motion pacing: demo | launch")
    .option("--theme <theme>", "Studio backdrop theme")
    .option("--window-frame <style>", "Window/device chrome style")
    .option("--brand <name>", "Optional corner brand watermark name")
    .option("--brand-badge <label>", "Optional pill badge next to brand watermark")
    .option("--brand-position <pos>", "Brand watermark corner")
    .option("--camera-3d", "Enable 3D perspective camera rig & specular glass sheen")
    .option("--no-camera-3d", "Disable 3D perspective camera rig")
    .option("--spotlight", "Enable focus spotlight vignette & accent rim")
    .option("--no-spotlight", "Disable focus spotlight vignette")
    .option("--window-url <label>", "Custom display URL in macOS titlebar pill")
    .option("--out <path>", "Output PNG file path")
    .option("--json", "Emit JSON metadata to stdout", false)
    .action(
      async (
        opts: SharedRenderFlags & {
          session: string;
          timestamp?: string;
          scene?: string;
          out?: string;
        },
        cmd: Command,
      ) => {
        const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
        try {
          let timestampMs: number | undefined;
          if (opts.timestamp !== undefined) {
            timestampMs = Number(opts.timestamp);
            if (!Number.isFinite(timestampMs) || timestampMs < 0) {
              throw new CliArgError(
                `Invalid --timestamp "${opts.timestamp}". Expected a non-negative number in ms.`,
              );
            }
          }

          let sceneIndex: number | undefined;
          if (opts.scene !== undefined) {
            sceneIndex = Number(opts.scene);
            if (!Number.isInteger(sceneIndex) || sceneIndex < 0) {
              throw new CliArgError(
                `Invalid --scene "${opts.scene}". Expected a non-negative integer index.`,
              );
            }
          }

          const config = buildRenderConfigFromFlags(opts);
          const spinner = jsonMode ? undefined : clack.spinner();
          spinner?.start("Rendering inspection still...");
          const still = await runInspectCommand({
            sessionDir: opts.session,
            outPath: opts.out,
            timestampMs,
            sceneIndex,
            config,
          });
          if (jsonMode) {
            writeJson({ ok: true, ...still });
          } else {
            spinner?.stop(
              `Saved ${still.outputPath} (${still.width}x${still.height}, scene=${still.sceneKind}/${still.sceneLayout}, zoom=${still.cameraScale}x)`,
            );
            clack.outro("Frame inspection ready.");
          }
          setCode(EXIT_CODES.OK);
        } catch (err) {
          handleFailure(err, jsonMode);
        }
      },
    );

  // Subcommand: doctor
  program
    .command("doctor")
    .description("Verify Node.js, Playwright Chromium, FFmpeg, and optional TTS availability")
    .option("--json", "Emit JSON to stdout", false)
    .action(async (opts: { json?: boolean }, cmd: Command) => {
      const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
      const report = await runDoctor();
      const code = report.ok ? EXIT_CODES.OK : EXIT_CODES.RUNTIME_ERROR;
      if (jsonMode) {
        writeJson(report);
      } else {
        clack.intro(`rolltape doctor (v${ROLLTAPE_VERSION})`);
        for (const check of report.checks) {
          const badge = check.ok ? "OK" : check.required ? "FAIL" : "INFO";
          const line = `[${badge}] ${check.name}: ${check.detail}`;
          if (check.ok) clack.log.success(line);
          else if (check.required) clack.log.error(line);
          else clack.log.info(line);
          if (check.fixHint) {
            clack.log.message(`       Fix: ${check.fixHint}`);
          }
        }
        clack.outro(report.ok ? "Environment ready to roll!" : "Fix required checks above.");
      }
      setCode(code);
    });

  // Subcommand: mcp
  program
    .command("mcp")
    .description("Start the stdio MCP server for coding agents (Claude Code, Cursor, Codex)")
    .action(async () => {
      if (hooks?.startMcp) {
        await hooks.startMcp();
      } else {
        await startMcpServer();
      }
      setCode(EXIT_CODES.OK);
    });

  // Expose final computed exitCode cleanly via helper property
  Object.defineProperty(program, "__exitCode", {
    get: () => exitCode,
  });

  return program;
}

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<number> {
  let exitCode: number = EXIT_CODES.OK;
  const program = createProgram({
    onResult: (code) => {
      exitCode = code;
    },
  });

  try {
    await program.parseAsync(["node", "rolltape", ...argv]);
    return exitCode;
  } catch (err) {
    if (err instanceof CommanderError) {
      if (err.code === "commander.helpDisplayed" || err.code === "commander.version") {
        return EXIT_CODES.OK;
      }
      return EXIT_CODES.INVALID_ARGS;
    }
    return classifyErrorExitCode(err);
  }
}

export * from "./exit-codes.js";
export * from "./doctor.js";
export * from "./orchestrator.js";
export * from "./profiles.js";

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isDirectExecution) {
  runCli().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = EXIT_CODES.PIPELINE_ERROR;
    },
  );
}
