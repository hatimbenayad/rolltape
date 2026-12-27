import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EXIT_CODES, runCli } from "../src/cli/index.js";
import { SCHEMA_VERSION, parseTelemetry, serializeStableJson } from "../src/schema/index.js";

const execFileAsync = promisify(execFile);

describe("U35 CLI `rolltape inspect` subcommand", () => {
  let tmpDir: string;
  let sessionDir: string;

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u35-"));
    sessionDir = path.join(tmpDir, "session");
    await mkdir(sessionDir, { recursive: true });

    const rawMp4 = path.join(sessionDir, "raw.mp4");
    await execFileAsync(
      "ffmpeg",
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=1280x720:rate=30:duration=0.6",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-pix_fmt",
        "yuv420p",
        rawMp4,
      ],
      { timeout: 20_000 },
    );

    const telemetry = parseTelemetry({
      version: SCHEMA_VERSION,
      capture: {
        url: "http://localhost:3000",
        viewportWidth: 1280,
        viewportHeight: 720,
        deviceScaleFactor: 2,
        fps: 30,
        durationMs: 600,
        rawVideoFile: "raw.mp4",
        recordingStartEpochMs: 1_798_325_100_000,
      },
      scenes: [
        {
          id: "scene-1",
          kind: "recording",
          layout: "split-left",
          title: "Overview",
          headline: "Overview",
          startMs: 0,
          endMs: 600,
        },
      ],
      events: [
        {
          type: "click",
          tMs: 200,
          x: 640,
          y: 360,
          button: "left",
          targetBox: { x: 520, y: 310, width: 240, height: 100 },
          spotlight: true,
          zoomHint: 1.7,
        },
      ],
    });
    await writeFile(path.join(sessionDir, "telemetry.json"), serializeStableJson(telemetry), "utf8");
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
  });

  it("renders a PNG still and returns launch metadata in --json mode, and rejects bad flags with exit code 2", async () => {
    const captureStdout = async (args: string[]) => {
      let buf = "";
      const orig = process.stdout.write.bind(process.stdout);
      process.stdout.write = ((chunk: string | Uint8Array): boolean => {
        buf += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
        return true;
      }) as typeof process.stdout.write;
      try {
        const code = await runCli(args);
        return { code, stdout: buf };
      } finally {
        process.stdout.write = orig;
      }
    };

    const badTs = await captureStdout([
      "inspect",
      "--session",
      sessionDir,
      "--timestamp",
      "-10",
      "--json",
    ]);
    expect(badTs.code).toBe(EXIT_CODES.INVALID_ARGS);

    const outPng = path.join(tmpDir, "cli-still.png");
    const okRes = await captureStdout([
      "inspect",
      "--session",
      sessionDir,
      "--style",
      "launch",
      "--timestamp",
      "280",
      "--out",
      outPng,
      "--json",
    ]);
    expect(okRes.code).toBe(EXIT_CODES.OK);
    const meta = JSON.parse(okRes.stdout) as {
      ok: boolean;
      outputPath: string;
      sceneKind: string;
      sceneLayout: string;
      camera3d: { enabled: boolean };
      spotlightActive: boolean;
    };
    expect(meta.ok).toBe(true);
    expect(meta.outputPath).toBe(outPng);
    expect(meta.sceneKind).toBe("recording");
    expect(meta.sceneLayout).toBe("split-left");
    expect(meta.camera3d.enabled).toBe(true);
    expect(meta.spotlightActive).toBe(true);
    expect((await stat(outPng)).size).toBeGreaterThan(10_000);
  }, 60_000);
});
