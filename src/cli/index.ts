import * as clack from "@clack/prompts";
import { Command, CommanderError } from "commander";
import { ROLLTAPE_VERSION } from "../index.js";
import { parseRenderConfig } from "../schema/index.js";
import type { RenderConfig } from "../schema/index.js";
import { runDoctor } from "./doctor.js";
import { CliArgError, EXIT_CODES, classifyErrorExitCode } from "./exit-codes.js";
import {
  runFullPipeline,
  runPlanCommand,
  runRecordCommand,
  runRenderCommand,
} from "./orchestrator.js";

interface SharedRenderFlags {
  preset?: string;
  theme?: string;
  windowFrame?: string;
  audio?: string;
  ttsProvider?: string;
  captions?: boolean;
  keystrokes?: boolean;
  windowUrl?: string;
  json?: boolean;
}

function buildRenderConfigInput(flags: SharedRenderFlags): Partial<RenderConfig> {
  const raw: Record<string, unknown> = {};
  if (flags.preset !== undefined) raw.preset = flags.preset;
  if (flags.theme !== undefined) raw.theme = flags.theme;
  if (flags.windowFrame !== undefined) raw.windowFrame = flags.windowFrame;
  if (flags.audio !== undefined) raw.audio = flags.audio;
  if (flags.ttsProvider !== undefined) raw.ttsProvider = flags.ttsProvider;
  if (flags.captions !== undefined) raw.captions = flags.captions;
  if (flags.keystrokes !== undefined) raw.keystrokes = flags.keystrokes;
  if (flags.windowUrl !== undefined) raw.windowUrl = flags.windowUrl;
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
    .option("--preset <preset>", "Output preset: 16:9 | 1:1 | 9:16 | gif", "16:9")
    .option(
      "--theme <theme>",
      "Studio backdrop theme: studio-dark | aurora | sunset | slate | minimal-light",
      "studio-dark",
    )
    .option(
      "--window-frame <style>",
      "Window chrome style: macos-dark | macos-light | minimal | none",
      "macos-dark",
    )
    .option("--audio <mode>", "Audio mode: sfx | off | tts", "sfx")
    .option("--tts-provider <provider>", "Optional TTS provider: silent | kokoro | edge-tts", "silent")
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

        const config = buildRenderConfigInput(opts);
        const spinner = jsonMode ? undefined : clack.spinner();
        if (!jsonMode) {
          clack.intro(`rolltape v${ROLLTAPE_VERSION}`);
          spinner?.start("Initializing Screen Studio pipeline...");
        }

        const result = await runFullPipeline({
          url,
          planPath: opts.plan,
          outPath: opts.out,
          workDir: opts.workDir,
          useAi: opts.ai,
          goal: opts.goal,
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
    .option("--ai", "Opt-in LLM storyboard refinement", false)
    .option("--goal <text>", "Optional narrative goal")
    .option("--json", "Emit JSON to stdout", false)
    .action(async (url: string, opts: {
      out?: string;
      projectDir?: string;
      ai?: boolean;
      goal?: string;
      json?: boolean;
    }, cmd: Command) => {
      const jsonMode = Boolean(opts.json || cmd.optsWithGlobals().json);
      try {
        const spinner = jsonMode ? undefined : clack.spinner();
        spinner?.start(`Discovering ${url}...`);
        const result = await runPlanCommand({
          url,
          outPath: opts.out,
          projectDir: opts.projectDir ?? process.cwd(),
          useAi: opts.ai,
          goal: opts.goal,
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
    .option("--preset <preset>", "Output preset: 16:9 | 1:1 | 9:16 | gif", "16:9")
    .option("--theme <theme>", "Studio backdrop theme", "studio-dark")
    .option("--window-frame <style>", "Window chrome style", "macos-dark")
    .option("--audio <mode>", "Audio mode: sfx | off | tts", "sfx")
    .option("--tts-provider <provider>", "Optional TTS provider: silent | kokoro | edge-tts", "silent")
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
        const config = buildRenderConfigInput(opts);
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
        setCode(EXIT_CODES.OK);
        return;
      }
      process.stderr.write("MCP server module will be wired in U09 (`rolltape mcp`).\n");
      setCode(EXIT_CODES.RUNTIME_ERROR);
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
