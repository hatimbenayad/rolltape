import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createRollTapeMcpServer } from "../src/mcp/index.js";
import { SCHEMA_VERSION, parseTelemetry, serializeStableJson } from "../src/schema/index.js";

const execFileAsync = promisify(execFile);

describe("U30 MCP Server Launch Mode Upgrade (plan_demo, render_video, inspect_frame)", () => {
  let client: Client;
  let httpServer: http.Server;
  let baseUrl: string;
  let tmpDir: string;
  let sessionDir: string;

  beforeAll(async () => {
    const mcpServer = createRollTapeMcpServer();
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await mcpServer.connect(serverTransport);

    client = new Client({ name: "rolltape-u30-client", version: "1.0.0" });
    await client.connect(clientTransport);

    httpServer = http.createServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<!doctype html><html><head><title>LaunchPad</title></head><body>
        <h1>Build faster</h1>
        <button data-testid="cta-start">Get Started</button>
      </body></html>`);
    });
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", () => resolve()));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;

    tmpDir = await mkdtemp(path.join(os.tmpdir(), "rolltape-u30-"));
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
        url: baseUrl,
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
          id: "scene-0-hook",
          kind: "title",
          title: "Meet LaunchPad.",
          headline: "Meet LaunchPad.",
          durationMs: 400,
          startMs: 0,
          endMs: 0,
        },
        {
          id: "scene-1-split",
          kind: "recording",
          layout: "split-left",
          transition: "whip-left",
          title: "Instant Focus",
          headline: "Instant Focus",
          startMs: 0,
          endMs: 600,
        },
      ],
      events: [
        {
          type: "click",
          tMs: 220,
          x: 640,
          y: 360,
          button: "left",
          targetBox: { x: 520, y: 310, width: 240, height: 100 },
          spotlight: true,
          zoomHint: 1.8,
        },
      ],
    });
    await writeFile(path.join(sessionDir, "telemetry.json"), serializeStableJson(telemetry), "utf8");
  });

  afterAll(async () => {
    await client.close();
    await rm(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 150 });
    await new Promise<void>((resolve, reject) =>
      httpServer.close((err) => (err ? reject(err) : resolve())),
    );
  });

  it("supports style=launch and pacing=launch in plan_demo", async () => {
    const outPlan = path.join(tmpDir, "launch.plan.json");
    const res = await client.callTool({
      name: "plan_demo",
      arguments: {
        url: baseUrl,
        outPath: outPlan,
        style: "launch",
        pacing: "launch",
        viewport: { width: 1280, height: 720 },
      },
    });
    expect(res.isError).toBeFalsy();

    const text = (res.content as Array<{ type: string; text?: string }>)[0]?.text ?? "{}";
    const parsed = JSON.parse(text) as {
      ok: boolean;
      style: string;
      pacing: string;
      plan: { scenes: Array<{ kind?: string }> };
    };
    expect(parsed.ok).toBe(true);
    expect(parsed.style).toBe("launch");
    expect(parsed.pacing).toBe("launch");
    expect(parsed.plan.scenes[0]?.kind).toBe("title");
    expect(parsed.plan.scenes[parsed.plan.scenes.length - 1]?.kind).toBe("outro");
  }, 30_000);

  it("returns sceneKind, sceneLayout, camera3d, and spotlightActive from inspect_frame in launch mode", async () => {
    // Inspect recording scene with active spotlight (400ms hook + 300ms into recording = 700ms)
    const inspected = await client.callTool({
      name: "inspect_frame",
      arguments: {
        sessionDir,
        timestampMs: 700,
        style: "launch",
        brand: { name: "LaunchPad", badge: "v0.2", position: "top-left" },
      },
    });
    expect(inspected.isError).toBeFalsy();

    const blocks = inspected.content as Array<{
      type: string;
      data?: string;
      mimeType?: string;
      text?: string;
    }>;
    expect(blocks.find((b) => b.type === "image")?.mimeType).toBe("image/png");

    const meta = JSON.parse(blocks.find((b) => b.type === "text")?.text ?? "{}") as {
      ok: boolean;
      sceneKind: string;
      sceneLayout: string;
      camera3d: { enabled: boolean; perspectivePx: number };
      spotlightActive: boolean;
    };
    expect(meta.ok).toBe(true);
    expect(meta.sceneKind).toBe("recording");
    expect(meta.sceneLayout).toBe("split-left");
    expect(meta.camera3d.enabled).toBe(true);
    expect(meta.spotlightActive).toBe(true);
  }, 60_000);

  it("renders a launch video via MCP render_video with style=launch, bgm=auto, brand, and 3D camera", async () => {
    const outMp4 = path.join(tmpDir, "mcp-launch.mp4");
    const rendered = await client.callTool({
      name: "render_video",
      arguments: {
        sessionDir,
        outPath: outMp4,
        preset: "16:9",
        style: "launch",
        theme: "pastel-aurora",
        brand: { name: "LaunchPad", position: "top-right" },
        bgm: { mode: "auto", volume: 0.25 },
      },
    });
    expect(rendered.isError).toBeFalsy();
    const text = (rendered.content as Array<{ type: string; text?: string }>)[0]?.text ?? "{}";
    const parsed = JSON.parse(text) as {
      ok: boolean;
      style: string;
      theme: string;
      audio: { bgmMode: string };
    };
    expect(parsed.ok).toBe(true);
    expect(parsed.style).toBe("launch");
    expect(parsed.theme).toBe("pastel-aurora");
    expect(parsed.audio.bgmMode).toBe("auto");
  }, 120_000);
});
