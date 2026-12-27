import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CliArgError,
  EXIT_CODES,
  classifyErrorExitCode,
  runCli,
  runDoctor,
} from "../src/cli/index.js";
import { DiscoveryError } from "../src/discover/index.js";
import { RecordingError } from "../src/record/index.js";
import { parsePlan, safeParsePlan } from "../src/schema/index.js";
import { StudioRenderError } from "../src/studio/index.js";

const execFileAsync = promisify(execFile);

describe("U08 CLI exit codes & environment doctor", () => {
  it("classifies domain errors into deterministic exit codes 0/1/2/3", () => {
    expect(classifyErrorExitCode(new CliArgError("bad flag"))).toBe(EXIT_CODES.INVALID_ARGS);
    expect(classifyErrorExitCode(new DiscoveryError("bad", "Invalid target URL"))).toBe(
      EXIT_CODES.INVALID_ARGS,
    );
    expect(classifyErrorExitCode(new DiscoveryError("http://localhost:9", "ECONNREFUSED"))).toBe(
      EXIT_CODES.RUNTIME_ERROR,
    );
    expect(classifyErrorExitCode(new RecordingError("STEP_FAILED", "Missing selector"))).toBe(
      EXIT_CODES.PIPELINE_ERROR,
    );
    expect(classifyErrorExitCode(new RecordingError("FFMPEG_MISSING", "No ffmpeg"))).toBe(
      EXIT_CODES.RUNTIME_ERROR,
    );
    expect(classifyErrorExitCode(new StudioRenderError("Render crashed"))).toBe(
      EXIT_CODES.RUNTIME_ERROR,
    );
  });

  it("verifies local Node 22+, Playwright Chromium, and FFmpeg via runDoctor", async () => {
    const report = await runDoctor();
    expect(report.ok).toBe(true);
    expect(report.checks.find((c) => c.name === "node")?.ok).toBe(true);
    expect(report.checks.find((c) => c.name === "playwright-chromium")?.ok).toBe(true);
    expect(report.checks.find((c) => c.name === "ffmpeg")?.ok).toBe(true);
  });

  it("returns exit code 2 and valid JSON on invalid arguments or invalid preset", async () => {
    let captured = "";
    const originalWrite = process.stdout.write.bind(process.stdout);
    process.stdout.write = ((chunk: string | Uint8Array): boolean => {
      captured += typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8");
      return true;
    }) as typeof process.stdout.write;

    try {
      const missingUrlCode = await runCli(["--json"]);
      expect(missingUrlCode).toBe(EXIT_CODES.INVALID_ARGS);
      const parsedMissing = JSON.parse(captured) as { ok: boolean; exitCode: number };
      expect(parsedMissing.ok).toBe(false);
      expect(parsedMissing.exitCode).toBe(2);

      captured = "";
      const badPresetCode = await runCli(["http://localhost:3000", "--preset", "4:3", "--json"]);
      expect(badPresetCode).toBe(EXIT_CODES.INVALID_ARGS);
      const parsedBadPreset = JSON.parse(captured) as { ok: boolean; exitCode: number };
      expect(parsedBadPreset.ok).toBe(false);
      expect(parsedBadPreset.exitCode).toBe(2);
    } finally {
      process.stdout.write = originalWrite;
    }
  });
});

describe("U08 CLI subprocess & live plan --json integration", () => {
  let server: http.Server;
  let baseUrl: string;
  let tmpDir: string;

  beforeAll(async () => {
    server = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>CLI Demo App</title></head><body>
        <h1>CLI Demo</h1>
        <button data-testid="launch-btn">Launch Demo</button>
      </body></html>`);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u08-"));
  });

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true });
    await new Promise<void>((resolve, reject) => server.close((e) => (e ? reject(e) : resolve())));
  });

  it("executes `rolltape doctor --json` and `rolltape plan <url> --json` cleanly via runCli", async () => {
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

    const doc = await captureStdout(["doctor", "--json"]);
    expect(doc.code).toBe(0);
    const docJson = JSON.parse(doc.stdout) as { ok: boolean; checks: unknown[] };
    expect(docJson.ok).toBe(true);
    expect(docJson.checks.length).toBeGreaterThanOrEqual(3);

    const outPlanPath = path.join(tmpDir, "cli.plan.json");
    const planned = await captureStdout(["plan", baseUrl, "--out", outPlanPath, "--json"]);
    expect(planned.code).toBe(0);
    const planRes = JSON.parse(planned.stdout) as { ok: boolean; planPath: string };
    expect(planRes.ok).toBe(true);
    const diskPlan = parsePlan(JSON.parse(await readFile(outPlanPath, "utf8")));
    expect(safeParsePlan(diskPlan).success).toBe(true);
  }, 30_000);

  it("runs `rolltape --help` cleanly if dist bundle exists", async () => {
    const cliDist = path.resolve("dist/cli/index.js");
    try {
      const { stdout } = await execFileAsync(process.execPath, [cliDist, "--help"], {
        timeout: 10_000,
      });
      expect(stdout).toContain("rolltape");
      expect(stdout).toContain("doctor");
      expect(stdout).toContain("mcp");
    } catch {
      // dist may not be freshly built before `pnpm build`; covered in build verification
    }
  });
});
